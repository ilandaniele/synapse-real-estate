import path from "node:path";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify, { type FastifyInstance, type FastifyRequest } from "fastify";
import type { Db } from "@synapse/db";
import { LocalStorage, type ObjectStorage } from "@synapse/storage";
import { defaultMediaBaseUrl, loadConfig, type Config } from "./config";
import { decorateAuth } from "./lib/auth";
import { isAllowedOrigin } from "./lib/origins";
import { decorateBuyerAuth } from "./lib/buyer-auth";
import { errorHandler, forbidden, notFoundHandler } from "./lib/errors";
import { googleSigningKeys, type GoogleKeys } from "./lib/google";
import { logMailer, smtpMailer, type Mailer } from "./lib/mailer";
import { registerMetrics } from "./lib/metrics";
import { stripeGateway, type PaymentGateway } from "./lib/stripe";
import { buildOpenApiDocument } from "./lib/openapi";
import authRoutes from "./routes/auth";
import buyerRoutes from "./routes/buyer";
import buyerPasswordResetRoutes from "./routes/buyer-password-reset";
import healthRoutes from "./routes/health";
import invitationAcceptRoutes from "./routes/invitations";
import passwordResetRoutes from "./routes/password-reset";
import publicRoutes from "./routes/public";
import salesInquiryRoutes from "./routes/sales-inquiries";
import reservationRoutes from "./routes/reservations";
import reservationAdminRoutes from "./routes/admin/reservations";
import { assetAdminRoutes, uploadRoutes } from "./routes/admin/assets";
import dashboardRoutes from "./routes/admin/dashboard";
import webhookRoutes from "./routes/admin/webhooks";
import organizationRoutes from "./routes/admin/organization";
import analyticsRoutes from "./routes/admin/analytics";
import developmentRoutes from "./routes/admin/developments";
import publicationRoutes from "./routes/admin/publications";
import invitationRoutes from "./routes/admin/invitations";
import floorPlanRoutes from "./routes/admin/floor-plans";
import galleryRoutes from "./routes/admin/gallery";
import jobRoutes from "./routes/admin/jobs";
import leadRoutes from "./routes/admin/leads";
import memberRoutes from "./routes/admin/members";
import pointOfInterestRoutes from "./routes/admin/points-of-interest";
import constructionUpdateRoutes from "./routes/admin/construction-updates";
import amenityRoutes from "./routes/admin/amenities";
import paymentPlanRoutes from "./routes/admin/payment-plans";
import buildingRoutes from "./routes/admin/buildings";
import sceneRoutes from "./routes/admin/scenes";
import unitRoutes from "./routes/admin/units";

export interface BuildAppOptions {
  db: Db;
  storageDir: string;
  config?: Partial<Omit<Config, "storageDir">>;
  /** Defaults to files under `storageDir`, served by the API at /media/. */
  storage?: ObjectStorage;
  /** Defaults to SMTP when `smtpUrl` is set, else the log outside production, else no email. */
  mailer?: Mailer;
  /** Defaults to Stripe Checkout when `paymentProvider` is "stripe"; tests inject a fake. */
  paymentGateway?: PaymentGateway;
  /** Defaults to Google's published keys; tests pass local ones. */
  googleKeys?: GoogleKeys;
  /** Per-IP requests/minute. Defaults: global 300, login 10, leads 5. */
  rateLimit?: { global?: number; login?: number; leads?: number; visits?: number; payments?: number };
  logger?: boolean;
}

const TEST_SECRET = "dev-only-secret-dev-only-secret-0123456789";
const MEDIA_CACHE = "public, max-age=604800, stale-while-revalidate=86400";
/** Demo assets are regenerated under the same path, so browsers revalidate them (cheap 304 via ETag). */
const DEMO_MEDIA_CACHE = "public, no-cache";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Upload URLs carry a signed token in the query string; keep it out of the logs. */
function redactedRequest(request: FastifyRequest) {
  return { method: request.method, url: request.url.replace(/([?&]token=)[^&]*/g, "$1[REDACTED]"), reqId: request.id };
}

/** Serves public prefixes of local storage; with S3 a CDN in front of the bucket serves them instead. */
async function registerLocalMedia(app: FastifyInstance, root: string) {
  await app.register(fastifyStatic, {
    root,
    prefix: "/media/",
    // Raw uploads (CAD files, unprocessed panoramas) are private; processed/published/demo outputs are public.
    allowedPath: (pathName) => !pathName.startsWith("/uploads"),
    dotfiles: "deny",
    index: false,
    list: false,
    setHeaders(reply, filePath) {
      reply.header("Cross-Origin-Resource-Policy", "cross-origin");
      const isDemo = path.relative(root, filePath).split(path.sep)[0] === "demo";
      reply.header("Cache-Control", isDemo ? DEMO_MEDIA_CACHE : MEDIA_CACHE);
      if (filePath.toLowerCase().endsWith(".svg")) {
        reply.header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
      }
    },
  });
}

function defaultMailer(config: Config, app: FastifyInstance): Mailer | null {
  if (config.smtpUrl) return smtpMailer(config.smtpUrl, config.mailFrom);
  return config.isProd ? null : logMailer(app.log);
}

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const publicApiUrl = options.config?.publicApiUrl ?? "http://localhost:4000";
  const config: Config = {
    isProd: false,
    port: 4000,
    databaseUrl: "",
    sessionSecret: TEST_SECRET,
    publicApiUrl,
    mediaBaseUrl: defaultMediaBaseUrl(publicApiUrl),
    corsOrigins: ["http://localhost:3000", "http://localhost:3001"],
    trustProxy: false,
    mailFrom: "Synapse <no-reply@synapse.local>",
    adminPublicUrl: "http://localhost:3001",
    globalRateLimit: 300,
    loginRateLimit: 10,
    leadRateLimit: 5,
    paymentProvider: "mock",
    reservationDeposit: "3000.00",
    showroomPublicUrl: "http://localhost:3000",
    ...options.config,
    storageDir: options.storageDir,
  };
  const limits = { global: config.globalRateLimit, login: config.loginRateLimit, leads: config.leadRateLimit, visits: 120, payments: 10, ...options.rateLimit };

  const app = Fastify({
    logger: options.logger ? { serializers: { req: redactedRequest } } : false,
    bodyLimit: 1024 * 1024,
    trustProxy: config.trustProxy,
    // Rows are validated with Zod; Fastify's own validation/serialisation stays out of the way.
  });
  app.decorate("db", options.db);
  app.decorate("config", config);
  const storage = options.storage ?? new LocalStorage(options.storageDir);
  app.decorate("storage", storage);
  app.decorate("mailer", options.mailer ?? defaultMailer(config, app));
  app.decorate("paymentGateway", options.paymentGateway ?? (config.stripe ? stripeGateway(config.stripe.apiUrl, config.stripe.secretKey) : null));
  decorateAuth(app);
  decorateBuyerAuth(app);
  app.setErrorHandler(errorHandler);
  app.setNotFoundHandler(notFoundHandler);

  app.addHook("onSend", async (request, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Referrer-Policy", "no-referrer");
    if (request.url.startsWith("/docs")) return; // swagger-ui ships its own CSP and needs framing rules off
    reply.header("X-Frame-Options", "DENY");
    reply.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  });

  // CSRF defence in depth on top of SameSite=Lax: browsers always send Origin on cross-site writes.
  app.addHook("onRequest", async (request) => {
    const origin = request.headers.origin;
    if (SAFE_METHODS.has(request.method) || !origin) return;
    if (!isAllowedOrigin(origin, config.corsOrigins)) throw forbidden("Origin not allowed");
  });

  await app.register(cors, {
    origin: (origin, done) => done(null, !origin || isAllowedOrigin(origin, config.corsOrigins)),
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    max: limits.global,
    timeWindow: "1 minute",
    allowList: (request) => request.url.startsWith("/media/") || request.url.startsWith("/health"),
    errorResponseBuilder: (_request, context) =>
      Object.assign(new Error(`Too many requests. Retry in ${Math.ceil(context.ttl / 1000)} s.`), { statusCode: 429 }),
  });

  if (!config.isProd) {
    await app.register(swagger, {
      mode: "static",
      specification: { document: buildOpenApiDocument(config.publicApiUrl) as never },
    });
    await app.register(swaggerUi, { routePrefix: "/docs" });
  }

  if (storage instanceof LocalStorage) await registerLocalMedia(app, storage.root);

  const googleKeys = options.googleKeys ?? googleSigningKeys();

  await app.register(healthRoutes);
  registerMetrics(app, config.metricsToken);

  await app.register(
    async (api) => {
      await api.register(authRoutes, { prefix: "/auth", loginRateLimit: limits.login, googleKeys });
      await api.register(buyerRoutes, { prefix: "/buyer", loginRateLimit: limits.login, googleKeys });
      await api.register(buyerPasswordResetRoutes, { prefix: "/buyer", credentialRateLimit: limits.login });
      await api.register(invitationAcceptRoutes, { prefix: "/auth", credentialRateLimit: limits.login });
      await api.register(passwordResetRoutes, { prefix: "/auth", credentialRateLimit: limits.login });
      await api.register(publicRoutes, { prefix: "/public", leadRateLimit: limits.leads, visitRateLimit: limits.visits });
      await api.register(salesInquiryRoutes, { prefix: "/public/sales-inquiries", rateLimit: limits.leads });
      await api.register(reservationRoutes, { prefix: "/public/reservations", createRateLimit: limits.leads, paymentRateLimit: limits.payments, statusRateLimit: limits.visits });
      await api.register(uploadRoutes);
      await api.register(
        async (admin) => {
          await admin.register(developmentRoutes);
          await admin.register(publicationRoutes);
          await admin.register(unitRoutes);
          await admin.register(sceneRoutes);
          await admin.register(floorPlanRoutes);
          await admin.register(galleryRoutes);
          await admin.register(pointOfInterestRoutes);
          await admin.register(constructionUpdateRoutes);
          await admin.register(amenityRoutes);
          await admin.register(paymentPlanRoutes);
          await admin.register(buildingRoutes);
          await admin.register(memberRoutes);
          await admin.register(invitationRoutes);
          await admin.register(leadRoutes);
          await admin.register(assetAdminRoutes);
          await admin.register(jobRoutes);
          await admin.register(dashboardRoutes);
          await admin.register(webhookRoutes);
          await admin.register(organizationRoutes);
          await admin.register(analyticsRoutes);
          await admin.register(reservationAdminRoutes);
        },
        { prefix: "/admin" },
      );
    },
    { prefix: "/api/v1" },
  );

  return app;
}

export { loadConfig };
