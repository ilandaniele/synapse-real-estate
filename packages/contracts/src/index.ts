import { z } from "zod";
import { CONSTRUCTION_STAGES, LEAD_KINDS, PROJECT_CATEGORIES, PROPERTY_TYPES, ROLES, UNIT_STATUSES, JOB_KINDS, JOB_STATUSES, RESERVATION_STATUSES, SITE_FONTS, TRANSLATED_LOCALES, isValidDecimalAmount } from "@synapse/domain";

export const Uuid = z.string().uuid();
/** A point in the masterplan model, in metres. */
export const ModelPoint = z.tuple([z.number(), z.number(), z.number()]);
const ModelPointInput = z.tuple([z.number().min(-10000).max(10000), z.number().min(-10000).max(10000), z.number().min(-10000).max(10000)]);
export const IsoDate = z.string().datetime({ offset: true });
export const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
export const Decimal = z.string().refine(isValidDecimalAmount, "Expected decimal string with up to 2 fractional digits");
export const Currency = z.string().regex(/^[A-Z]{3}$/);
export const UnitStatus = z.enum(UNIT_STATUSES);
export const PropertyType = z.enum(PROPERTY_TYPES);
export const ProjectCategory = z.enum(PROJECT_CATEGORIES);
export const ConstructionStage = z.enum(CONSTRUCTION_STAGES);
export const YearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Formato AAAA-MM");
export const Role = z.enum(ROLES);
export const LeadKind = z.enum(LEAD_KINDS);
export type LeadKind = z.infer<typeof LeadKind>;
/** E.164 with the leading "+", e.g. "+5491155550000". */
export const WhatsappNumber = z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Expected an international number like +5491155550000");
/** A site-relative path like "/recorridos/obra/" or an https URL. */
export const WalkthroughUrl = z.string().trim().max(300).regex(/^(\/(?!\/)\S*|https:\/\/\S+)$/, "Ruta que empiece con / o URL https://");
export const SiteFont = z.enum(SITE_FONTS);
export const JobKind = z.enum(JOB_KINDS);
export const JobStatus = z.enum(JOB_STATUSES);

export const PanoPosition = z.object({
  yaw: z.number().min(-Math.PI).max(Math.PI),
  pitch: z.number().min(-Math.PI / 2).max(Math.PI / 2),
});
export const NormalizedPoint = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });
export const CameraRoute = z.array(NormalizedPoint).max(100);

/** Translated text per non-base locale; a blank or missing field falls back to the base-language text. */
const translationsOf = <F extends z.ZodRawShape>(fields: F) =>
  z.partialRecord(z.enum(TRANSLATED_LOCALES), z.object(fields).partial());
const text = (max: number) => z.string().trim().max(max);

const HotspotTranslations = translationsOf({ label: text(80), description: text(500) });
const SceneTranslations = translationsOf({ name: text(80), variantLabel: text(40) });
const FloorPlanTranslations = translationsOf({ name: text(120) });
const GalleryItemTranslations = translationsOf({ title: text(120) });
const PointOfInterestTranslations = translationsOf({ name: text(120), distanceText: text(80), description: text(1000) });
const ConstructionUpdateTranslations = translationsOf({ title: text(120), description: text(2000) });
const AmenityTranslations = translationsOf({ name: text(120), description: text(2000) });
const PaymentPlanTranslations = translationsOf({ name: text(120), description: text(1000) });
const UnitTranslations = translationsOf({ name: text(120), description: text(4000), orientation: text(80) });
const DevelopmentTranslations = translationsOf({ tagline: text(200), description: text(4000) });

export const HotspotType = z.enum(["NAVIGATION", "INFO"]);
export const Hotspot = z.object({
  id: Uuid,
  sceneId: Uuid,
  type: HotspotType,
  label: z.string().min(1).max(80),
  yaw: z.number(),
  pitch: z.number(),
  targetSceneId: Uuid.nullable(),
  description: z.string().max(500).nullable(),
  translations: HotspotTranslations.default({}),
});
export type Hotspot = z.infer<typeof Hotspot>;

/** Marzipano cube tiles: `<baseUrl>/<z>/<face>/<row>/<col>.jpg`, with `<baseUrl>/preview.jpg` as level 0. */
export const CubeMapTiles = z.object({
  baseUrl: z.string(),
  tileSize: z.number().int().positive(),
  faceSizes: z.array(z.number().int().positive()).min(1),
});
export type CubeMapTiles = z.infer<typeof CubeMapTiles>;

export const Scene = z.object({
  id: Uuid,
  unitId: Uuid.nullable(),
  developmentId: Uuid,
  slug: Slug,
  name: z.string().min(1).max(80),
  sortOrder: z.number().int(),
  panoramaUrl: z.string(),
  previewUrl: z.string().nullable(),
  thumbnailUrl: z.string().nullable(),
  cubeMap: CubeMapTiles.nullable().default(null),
  initialView: PanoPosition.extend({ fov: z.number().min(0.3).max(2.2) }),
  floorPlanPoint: NormalizedPoint.nullable(),
  hotspots: z.array(Hotspot),
  translations: SceneTranslations.default({}),
  variantOf: Uuid.nullable().default(null),
  variantLabel: z.string().nullable().default(null),
});
export type Scene = z.infer<typeof Scene>;

export const FloorPlan = z.object({
  id: Uuid,
  unitId: Uuid.nullable(),
  name: z.string(),
  imageUrl: z.string(),
  width: z.number().positive(),
  height: z.number().positive(),
  cameraRoute: CameraRoute.default([]),
  /** Walkable GLB of the unit, when one was exported from its Blender model. */
  modelUrl: z.string().nullable().default(null),
  translations: FloorPlanTranslations.default({}),
});
export type FloorPlan = z.infer<typeof FloorPlan>;

export const GalleryItem = z.object({
  id: Uuid,
  unitId: Uuid.nullable(),
  title: z.string(),
  imageUrl: z.string(),
  credit: z.string(),
  sortOrder: z.number().int(),
  translations: GalleryItemTranslations.default({}),
});
export type GalleryItem = z.infer<typeof GalleryItem>;

export const PointOfInterest = z.object({
  id: Uuid,
  name: z.string(),
  category: z.enum(["BEACH", "SCHOOL", "HEALTH", "SHOPPING", "TRANSPORT", "GOLF", "RESTAURANT"]),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  distanceText: z.string().nullable(),
  description: z.string().default(""),
  translations: PointOfInterestTranslations.default({}),
});
export type PointOfInterest = z.infer<typeof PointOfInterest>;

export const IsoDay = z.iso.date();

/** One «avance de obra» entry: overall progress of the development on a given day. */
export const ConstructionUpdate = z.object({
  id: Uuid,
  day: IsoDay,
  percent: z.number().int().min(0).max(100),
  title: z.string(),
  description: z.string(),
  imageUrl: z.string().nullable(),
  translations: ConstructionUpdateTranslations.default({}),
});
export type ConstructionUpdate = z.infer<typeof ConstructionUpdate>;

/** A shared facility of the development (pool, gym, coworking...), with an optional render. */
export const Amenity = z.object({
  id: Uuid,
  name: z.string(),
  description: z.string(),
  imageUrl: z.string().nullable(),
  sortOrder: z.number().int(),
  markerPosition: ModelPoint.nullable().default(null),
  translations: AmenityTranslations.default({}),
});
export type Amenity = z.infer<typeof Amenity>;

/** A way to pay for any unit of the development: a down payment and optional monthly installments. */
export const PaymentPlan = z.object({
  id: Uuid,
  name: z.string(),
  description: z.string(),
  downPaymentPercent: z.number().int(),
  installments: z.number().int(),
  sortOrder: z.number().int(),
  translations: PaymentPlanTranslations.default({}),
});
export type PaymentPlan = z.infer<typeof PaymentPlan>;

/** A building of the development; its units sit on floors 0 (ground) to floors - 1. */
export const Building = z.object({
  id: Uuid,
  developmentId: Uuid,
  code: z.string(),
  name: z.string(),
  floors: z.number().int(),
  markerPosition: ModelPoint.nullable().default(null),
});
export type Building = z.infer<typeof Building>;

export const Unit = z.object({
  id: Uuid,
  developmentId: Uuid,
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(120),
  slug: Slug,
  status: UnitStatus,
  /** Null in the public manifest when the price is shown as «Consultar». */
  price: Decimal.nullable(),
  priceVisible: z.boolean().default(true),
  propertyType: PropertyType.default("SINGLE_HOUSE"),
  currency: Currency,
  interiorArea: z.number().nonnegative(),
  plotArea: z.number().nonnegative(),
  terraceArea: z.number().nonnegative(),
  bedrooms: z.number().int().nonnegative(),
  bathrooms: z.number().int().nonnegative(),
  floors: z.number().int().positive(),
  buildingId: Uuid.nullable().default(null),
  floorLevel: z.number().int().min(0).max(199).nullable().default(null),
  unitType: z.string(),
  sector: z.string(),
  orientation: z.string().nullable(),
  description: z.string().max(4000),
  meshNames: z.array(z.string()),
  labelPosition: ModelPoint.nullable(),
  translations: UnitTranslations.default({}),
  updatedAt: IsoDate,
});
export type Unit = z.infer<typeof Unit>;

export const Development = z.object({
  id: Uuid,
  organizationId: Uuid,
  slug: Slug,
  name: z.string(),
  tagline: z.string(),
  description: z.string(),
  city: z.string(),
  country: z.string(),
  address: z.string().default(""),
  category: ProjectCategory.nullable().default(null),
  constructionStage: ConstructionStage.nullable().default(null),
  deliveryDate: YearMonth.nullable().default(null),
  floors: z.number().int().positive().nullable().default(null),
  lat: z.number(),
  lng: z.number(),
  heroImageUrl: z.string().nullable(),
  modelUrl: z.string().nullable(),
  currency: Currency,
  whatsappNumber: z.string().nullable().default(null),
  walkthroughUrl: z.string().nullable().default(null),
  translations: DevelopmentTranslations.default({}),
  updatedAt: IsoDate,
});
export type Development = z.infer<typeof Development>;

/** Public, versioned snapshot served to the showroom. */
export const DevelopmentManifest = z.object({
  version: z.number().int().positive(),
  publishedAt: IsoDate,
  development: Development,
  units: z.array(Unit),
  scenes: z.array(Scene),
  floorPlans: z.array(FloorPlan),
  gallery: z.array(GalleryItem),
  pointsOfInterest: z.array(PointOfInterest),
  constructionUpdates: z.array(ConstructionUpdate).default([]),
  amenities: z.array(Amenity).default([]),
  paymentPlans: z.array(PaymentPlan).default([]),
  buildings: z.array(Building).default([]),
});
export type DevelopmentManifest = z.infer<typeof DevelopmentManifest>;

export const BrandColor = z.string().regex(/^#[0-9a-f]{6}$/i, "Color hexadecimal, p. ej. #0b1220");

const OrganizationBrandingFields = z.object({
  name: z.string().trim().min(1).max(80),
  tagline: z.string().trim().max(160),
  about: z.string().trim().max(1200),
  brandColor: BrandColor,
  accentColor: BrandColor,
  headingFont: SiteFont,
  bodyFont: SiteFont,
  whatsappNumber: WhatsappNumber.nullable(),
});
export const OrganizationBranding = OrganizationBrandingFields.extend({
  about: OrganizationBrandingFields.shape.about.default(""),
  accentColor: BrandColor.default("#d9b46a"),
  headingFont: SiteFont.default("system"),
  bodyFont: SiteFont.default("system"),
  whatsappNumber: OrganizationBrandingFields.shape.whatsappNumber.default(null),
});
export type OrganizationBranding = z.infer<typeof OrganizationBranding>;
export const OrganizationBrandingPatch = OrganizationBrandingFields.partial().extend({ logoAssetId: Uuid.nullable().optional() });
export type OrganizationBrandingPatch = z.infer<typeof OrganizationBrandingPatch>;

export const Organization = OrganizationBranding.extend({ slug: Slug, logoUrl: z.string().nullable().default(null) });
export type Organization = z.infer<typeof Organization>;

/** A published development as listed on its organization's portfolio. */
export const PortfolioDevelopment = z.object({
  development: Development,
  availableUnits: z.number().int().nonnegative(),
  totalUnits: z.number().int().nonnegative(),
  priceFrom: z.string().nullable().default(null),
  bedroomsMin: z.number().int().nonnegative().nullable().default(null),
  bedroomsMax: z.number().int().nonnegative().nullable().default(null),
});
export type PortfolioDevelopment = z.infer<typeof PortfolioDevelopment>;

export const OrganizationPortfolio = z.object({
  organization: Organization,
  developments: z.array(PortfolioDevelopment),
});
export type OrganizationPortfolio = z.infer<typeof OrganizationPortfolio>;

/** The published developments of an organization that list a unit slug, so a link without its project still opens. */
export const UnitDevelopments = z.object({ developments: z.array(Slug) });
export type UnitDevelopments = z.infer<typeof UnitDevelopments>;

/** The visitor's own property in a «Cotizá tu propiedad» request. */
export const LeadValuation = z.object({
  address: z.string().trim().min(5).max(200),
  propertyType: PropertyType,
  area: z.number().positive().max(100000),
  bedrooms: z.number().int().min(0).max(50).optional(),
});
export type LeadValuation = z.infer<typeof LeadValuation>;

const PhoneNumber = z
  .string()
  .trim()
  .regex(/^[+0-9 ()-]{6,25}$/);

const LeadFields = z.object({
  developmentSlug: Slug,
  unitId: Uuid.nullable().optional(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: PhoneNumber.optional().or(z.literal("")),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true, { message: "Consent is required" }),
  website: z.string().max(0).optional(),
  kind: LeadKind.optional(),
  valuation: LeadValuation.optional(),
});
export const LeadInput = LeadFields.refine((lead) => (lead.kind === "VALUATION") === (lead.valuation !== undefined), {
  message: "A valuation request needs the property details, and only a valuation request carries them",
  path: ["valuation"],
});
export type LeadInput = z.infer<typeof LeadInput>;

export const SALES_PROFILES = ["Inmobiliaria", "Estudio de arquitectura o ingeniería", "Desarrolladora", "Otro"] as const;

/** A real-estate company asking Synapse Real Estate for a demo or a quote. */
export const SalesInquiryInput = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  phone: PhoneNumber,
  profile: z.enum(SALES_PROFILES).optional(),
  message: z.string().trim().max(2000).optional(),
  consent: z.literal(true, { message: "Consent is required" }),
  website: z.string().max(0).optional(),
});
export type SalesInquiryInput = z.infer<typeof SalesInquiryInput>;

export const Lead = z.object({
  id: Uuid,
  developmentId: Uuid,
  unitId: Uuid.nullable(),
  unitCode: z.string().nullable(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  message: z.string().nullable(),
  kind: LeadKind,
  valuation: LeadValuation.nullable(),
  source: z.string(),
  createdAt: IsoDate,
});
export type Lead = z.infer<typeof Lead>;

export const LoginInput = z.object({ email: z.string().email(), password: z.string().min(8).max(200) });
export type LoginInput = z.infer<typeof LoginInput>;
/** The ID token Google Identity Services hands the page after the user picks an account. */
export const GoogleLoginInput = z.object({ credential: z.string().min(1).max(4096) });
export const AuthProviders = z.object({ google: z.object({ clientId: z.string() }).nullable() });
export type AuthProviders = z.infer<typeof AuthProviders>;
export const SessionUser = z.object({
  id: Uuid,
  email: z.string(),
  name: z.string(),
  organizationId: Uuid,
  organizationName: z.string(),
  role: Role,
});
export type SessionUser = z.infer<typeof SessionUser>;

export const UnitInput = Unit.omit({ id: true, developmentId: true, updatedAt: true, slug: true }).extend({
  price: Decimal,
  priceVisible: z.boolean().optional(),
  propertyType: PropertyType.optional(),
  buildingId: Uuid.nullable().optional(),
  floorLevel: z.number().int().min(0).max(199).nullable().optional(),
  slug: Slug.optional(),
  translations: UnitTranslations.optional(),
});
export type UnitInput = z.infer<typeof UnitInput>;
export const UnitPatch = UnitInput.partial();
export const AvailabilityInput = z.object({ status: UnitStatus, reason: z.string().max(300).optional() });
export const UnitBulkRow = z.object({
  id: Uuid,
  status: UnitStatus.optional(),
  price: Decimal.optional(),
  priceVisible: z.boolean().optional(),
  floorLevel: z.number().int().min(0).max(199).optional(),
});
export type UnitBulkRow = z.infer<typeof UnitBulkRow>;
export const UnitBulkPatch = z.object({
  units: z
    .array(UnitBulkRow)
    .min(1)
    .max(200)
    .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length, "Each unit may appear only once"),
});
export type UnitBulkPatch = z.infer<typeof UnitBulkPatch>;

export const DevelopmentInput = Development.pick({
  name: true,
  tagline: true,
  description: true,
  city: true,
  country: true,
  lat: true,
  lng: true,
  currency: true,
}).extend({
  slug: Slug,
  address: z.string().trim().max(160).optional(),
  category: ProjectCategory.nullable().optional(),
  constructionStage: ConstructionStage.nullable().optional(),
  deliveryDate: YearMonth.nullable().optional(),
  floors: z.number().int().min(1).max(200).nullable().optional(), whatsappNumber: WhatsappNumber.nullable().optional(), walkthroughUrl: WalkthroughUrl.nullable().optional(), translations: DevelopmentTranslations.optional() });

const SceneFields = z.object({
  unitId: Uuid.nullable(),
  slug: Slug,
  name: z.string().min(1).max(80),
  sortOrder: z.number().int(),
  panoramaAssetId: Uuid.nullable().optional(),
  panoramaUrl: z.string().optional(),
  initialView: Scene.shape.initialView.optional(),
  floorPlanPoint: NormalizedPoint.nullable().optional(),
  translations: SceneTranslations.optional(),
  variantOf: Uuid.nullable().optional(),
  variantLabel: z.string().trim().min(1).max(40).nullable().optional(),
});
export const SceneInput = SceneFields.extend({ sortOrder: z.number().int().default(0) });
export const ScenePatch = SceneFields.partial();
export const HotspotInput = Hotspot.omit({ id: true, sceneId: true }).extend({
  description: z.string().max(500).nullable().optional(),
  translations: HotspotTranslations.optional(),
});
export const HotspotPatch = HotspotInput.partial();

/** An image is given either as an uploaded asset (published on save) or as a media path / https URL. */
const ImageSource = z.object({
  imageAssetId: Uuid.optional(),
  imageUrl: z.string().min(1).max(2000).optional(),
});

const FloorPlanFields = ImageSource.extend({
  unitId: Uuid.nullable(),
  name: z.string().min(1).max(120),
  width: z.number().positive().max(100_000),
  height: z.number().positive().max(100_000),
  cameraRoute: CameraRoute.optional(),
  translations: FloorPlanTranslations.optional(),
});
export const FloorPlanInput = FloorPlanFields.extend({ unitId: Uuid.nullable().default(null) });
export type FloorPlanInput = z.infer<typeof FloorPlanInput>;
export const FloorPlanPatch = FloorPlanFields.partial();

const GalleryItemFields = ImageSource.extend({
  unitId: Uuid.nullable(),
  title: z.string().min(1).max(120),
  credit: z.string().max(200),
  sortOrder: z.number().int(),
  translations: GalleryItemTranslations.optional(),
});
export const GalleryItemInput = GalleryItemFields.extend({
  unitId: Uuid.nullable().default(null),
  credit: z.string().max(200).default(""),
  sortOrder: z.number().int().default(0),
});
export type GalleryItemInput = z.infer<typeof GalleryItemInput>;
export const GalleryItemPatch = GalleryItemFields.partial();

const PointOfInterestFields = PointOfInterest.omit({ id: true }).extend({
  name: z.string().min(1).max(120),
  distanceText: z.string().max(80).nullable(),
  description: z.string().max(1000),
  translations: PointOfInterestTranslations.optional(),
});
export const PointOfInterestInput = PointOfInterestFields.extend({
  distanceText: z.string().max(80).nullable().default(null),
  description: z.string().max(1000).default(""),
});
export type PointOfInterestInput = z.infer<typeof PointOfInterestInput>;
export const PointOfInterestPatch = PointOfInterestFields.partial();

const ConstructionUpdateFields = ImageSource.extend({
  day: IsoDay,
  percent: z.number().int().min(0).max(100),
  title: z.string().trim().min(1).max(120),
  description: z.string().max(2000),
  translations: ConstructionUpdateTranslations.optional(),
});
export const ConstructionUpdateInput = ConstructionUpdateFields.extend({ description: z.string().max(2000).default("") });
export type ConstructionUpdateInput = z.infer<typeof ConstructionUpdateInput>;
export const ConstructionUpdatePatch = ConstructionUpdateFields.partial();

const SortOrder = z.number().int().min(0).max(1000);
const AmenityFields = ImageSource.extend({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000),
  sortOrder: SortOrder,
  markerPosition: ModelPointInput.nullable(),
  translations: AmenityTranslations.optional(),
});
export const AmenityInput = AmenityFields.extend({ description: z.string().max(2000).default(""), sortOrder: SortOrder.default(0), markerPosition: ModelPointInput.nullable().default(null) });
export type AmenityInput = z.infer<typeof AmenityInput>;
export const AmenityPatch = AmenityFields.partial();

const PaymentPlanFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000),
  downPaymentPercent: z.number().int().min(0).max(100),
  installments: z.number().int().min(0).max(360),
  sortOrder: SortOrder,
  translations: PaymentPlanTranslations.optional(),
});
export const PaymentPlanInput = PaymentPlanFields.extend({ description: z.string().max(1000).default(""), installments: z.number().int().min(0).max(360).default(0), sortOrder: SortOrder.default(0) });
export type PaymentPlanInput = z.infer<typeof PaymentPlanInput>;
export const PaymentPlanPatch = PaymentPlanFields.partial();

export const BuildingInput = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(120),
  floors: z.number().int().min(1).max(200),
  markerPosition: ModelPointInput.nullable().default(null),
});
export type BuildingInput = z.infer<typeof BuildingInput>;
export const BuildingPatch = BuildingInput.extend({ markerPosition: ModelPointInput.nullable() }).partial();

export const NewPassword = z.string().min(12).max(200);
export const PasswordChangeInput = z.object({ currentPassword: z.string().min(1).max(200), newPassword: NewPassword });
export type PasswordChangeInput = z.infer<typeof PasswordChangeInput>;

export const Member = z.object({
  id: Uuid,
  userId: Uuid,
  email: z.string(),
  name: z.string(),
  role: Role,
  createdAt: IsoDate,
});
export type Member = z.infer<typeof Member>;
export const MemberInput = z.object({
  email: z.string().trim().email().max(254),
  name: z.string().trim().min(1).max(120),
  role: Role,
  password: NewPassword,
});
export type MemberInput = z.infer<typeof MemberInput>;
export const MemberPatch = z.object({ role: Role });

const Email = z.string().trim().email().max(254);
const Token = z.string().min(20).max(200);
export const TokenBody = z.object({ token: Token });

export const Invitation = z.object({
  id: Uuid,
  email: z.string(),
  role: Role,
  expiresAt: IsoDate,
  createdAt: IsoDate,
});
export type Invitation = z.infer<typeof Invitation>;
/** `inviteLink` is set only when no SMTP server is configured, so the inviter can share it by hand. */
export const InvitationCreated = Invitation.extend({ inviteLink: z.string().url().nullable() });
export type InvitationCreated = z.infer<typeof InvitationCreated>;
export const PasswordResetLink = z.object({ resetLink: z.string().url(), expiresAt: IsoDate });
export type PasswordResetLink = z.infer<typeof PasswordResetLink>;
export const InvitationInput = z.object({ email: Email, role: Role });
export type InvitationInput = z.infer<typeof InvitationInput>;
export const InvitationPreview = z.object({ email: z.string(), role: Role, organizationName: z.string(), expiresAt: IsoDate });
export type InvitationPreview = z.infer<typeof InvitationPreview>;
export const InvitationAccept = z.object({ token: Token, name: z.string().trim().min(1).max(120), password: NewPassword });
export type InvitationAccept = z.infer<typeof InvitationAccept>;
export const PasswordResetRequest = z.object({ email: Email });
export type PasswordResetRequest = z.infer<typeof PasswordResetRequest>;
export const PasswordResetConfirm = z.object({ token: Token, password: NewPassword });
export type PasswordResetConfirm = z.infer<typeof PasswordResetConfirm>;

export const UploadRequest = z.object({
  filename: z.string().min(1).max(200),
  size: z.number().int().positive(),
  contentType: z.string().max(100),
});
export const UploadTicket = z.object({
  assetId: Uuid,
  uploadUrl: z.string(),
  expiresAt: IsoDate,
  /** True when the PUT goes straight to object storage: the client must then call `POST /admin/assets/:id/complete`. */
  requiresCompletion: z.boolean(),
});

export const Asset = z.object({
  id: Uuid,
  filename: z.string(),
  kind: z.string().nullable(),
  size: z.number(),
  status: z.enum(["PENDING_UPLOAD", "UPLOADED", "REJECTED"]),
  url: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  createdAt: IsoDate,
});
export type Asset = z.infer<typeof Asset>;

export const JobInput = z.object({ kind: JobKind, assetId: Uuid, developmentId: Uuid.optional() });
export const Job = z.object({
  id: Uuid,
  kind: JobKind,
  status: JobStatus,
  assetId: Uuid.nullable(),
  attempts: z.number().int(),
  error: z.string().nullable(),
  result: z.record(z.string(), z.unknown()).nullable(),
  logs: z.array(z.object({ at: IsoDate, level: z.enum(["info", "warn", "error"]), message: z.string() })),
  createdAt: IsoDate,
  updatedAt: IsoDate,
});
export type Job = z.infer<typeof Job>;

export const Publication = z.object({
  id: Uuid,
  developmentId: Uuid,
  version: z.number().int(),
  publishedBy: z.string(),
  publishedAt: IsoDate,
  restoredFromVersion: z.number().int().nullable(),
});
export type Publication = z.infer<typeof Publication>;

export const PublicationDiffSection = z.enum(["development", "units", "scenes", "floorPlans", "gallery", "pointsOfInterest", "constructionUpdates", "amenities", "paymentPlans", "buildings"]);
export type PublicationDiffSection = z.infer<typeof PublicationDiffSection>;

export const FieldChange = z.object({ field: z.string(), before: z.unknown(), after: z.unknown() });
export type FieldChange = z.infer<typeof FieldChange>;

export const EntityChange = z.object({
  section: PublicationDiffSection,
  id: z.string(),
  label: z.string(),
  kind: z.enum(["added", "removed", "changed"]),
  fields: z.array(FieldChange),
});
export type EntityChange = z.infer<typeof EntityChange>;

export const PublicationDiff = z.object({
  from: z.number().int(),
  to: z.number().int(),
  changes: z.array(EntityChange),
});
export type PublicationDiff = z.infer<typeof PublicationDiff>;

export const CompareQuery = z.object({
  from: z.coerce.number().int().positive(),
  to: z.coerce.number().int().positive(),
});
export type CompareQuery = z.infer<typeof CompareQuery>;

export const ApiError = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});
export type ApiError = z.infer<typeof ApiError>;

export const WEBHOOK_EVENTS = ["lead.created"] as const;
export const WebhookEndpointInput = z.object({
  url: z
    .string()
    .trim()
    .url()
    .max(2048)
    .refine((value) => /^https?:\/\//i.test(value), "URL must use http or https"),
  description: z.string().trim().max(200).optional(),
});
export type WebhookEndpointInput = z.infer<typeof WebhookEndpointInput>;
export const WebhookEndpoint = z.object({
  id: Uuid,
  url: z.string(),
  description: z.string().nullable(),
  createdAt: IsoDate,
});
export type WebhookEndpoint = z.infer<typeof WebhookEndpoint>;
/** Only the creation response carries the signing secret. */
export const WebhookEndpointCreated = WebhookEndpoint.extend({ secret: z.string() });
export type WebhookEndpointCreated = z.infer<typeof WebhookEndpointCreated>;
export const WebhookDelivery = z.object({
  id: Uuid,
  event: z.enum(WEBHOOK_EVENTS),
  status: z.enum(["PENDING", "DELIVERED", "FAILED"]),
  attempts: z.number().int(),
  responseStatus: z.number().int().nullable(),
  lastError: z.string().nullable(),
  nextAttemptAt: IsoDate,
  deliveredAt: IsoDate.nullable(),
  createdAt: IsoDate,
});
export type WebhookDelivery = z.infer<typeof WebhookDelivery>;

export const VISIT_KINDS = ["UNIT", "SCENE"] as const;
export const ANALYTICS_RANGES = [7, 30, 90] as const;
/** Sent by the showroom when a visitor opens a unit sheet or a tour scene. */
export const VisitEventInput = z.object({
  developmentSlug: Slug,
  kind: z.enum(VISIT_KINDS),
  targetId: Uuid,
});
export type VisitEventInput = z.infer<typeof VisitEventInput>;
export const AnalyticsQuery = z.object({
  days: z.coerce
    .number()
    .int()
    .refine((value) => (ANALYTICS_RANGES as readonly number[]).includes(value), "days must be 7, 30 or 90")
    .default(30),
});
export type AnalyticsQuery = z.infer<typeof AnalyticsQuery>;
export const VisitAnalytics = z.object({
  days: z.number().int(),
  units: z.array(z.object({ id: Uuid, code: z.string(), name: z.string(), views: z.number().int() })),
  scenes: z.array(z.object({ id: Uuid, name: z.string(), unitCode: z.string().nullable(), views: z.number().int() })),
});
export type VisitAnalytics = z.infer<typeof VisitAnalytics>;

/** What the showroom needs to offer online reservations; `enabled` is false when no payment provider is set. */
export const ReservationSettings = z.object({ enabled: z.boolean(), depositAmount: Decimal.nullable() });
export type ReservationSettings = z.infer<typeof ReservationSettings>;
export const ReservationInput = LeadFields.pick({ developmentSlug: true, name: true, email: true, phone: true, consent: true }).extend({
  unitId: Uuid,
});
export type ReservationInput = z.infer<typeof ReservationInput>;
/**
 * `checkoutToken` authorises the payment step and the status check; it is returned once and only its hash is stored.
 * `checkoutUrl` is the hosted payment page (Stripe Checkout), null with the mock provider.
 */
export const ReservationCreated = z.object({
  id: Uuid,
  checkoutToken: z.string(),
  unitCode: z.string(),
  depositAmount: Decimal,
  currency: Currency,
  checkoutUrl: z.string().url().nullable(),
});
export type ReservationCreated = z.infer<typeof ReservationCreated>;
/** The mock provider lets a test or a demo choose the outcome that a real card network would decide. */
export const MockPaymentInput = z.object({ checkoutToken: z.string().min(20).max(100), outcome: z.enum(["approve", "decline"]) });
export type MockPaymentInput = z.infer<typeof MockPaymentInput>;
export const ReservationStatus = z.enum(RESERVATION_STATUSES);
/** What the buyer sees after returning from the hosted payment page. */
export const ReservationProgress = z.object({ status: ReservationStatus, unitCode: z.string() });
export type ReservationProgress = z.infer<typeof ReservationProgress>;
export const Reservation = z.object({
  id: Uuid,
  developmentId: Uuid,
  unitId: Uuid,
  unitCode: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  depositAmount: Decimal,
  currency: Currency,
  status: ReservationStatus,
  paymentProvider: z.string(),
  paymentRef: z.string().nullable(),
  paidAt: IsoDate.nullable(),
  createdAt: IsoDate,
});
export type Reservation = z.infer<typeof Reservation>;

/** Public showroom accounts; a separate population from staff users. */
export const BuyerRegisterInput = z.object({ name: z.string().trim().min(1).max(120), email: Email, password: NewPassword });
export type BuyerRegisterInput = z.infer<typeof BuyerRegisterInput>;
export const BuyerProfile = z.object({ id: Uuid, email: z.string(), name: z.string(), favoriteUnitIds: z.array(Uuid) });
export type BuyerProfile = z.infer<typeof BuyerProfile>;
/** Favorited units as the latest publication shows them, newest favorite first. */
export const BuyerFavorites = z.object({ items: z.array(Unit) });
export type BuyerFavorites = z.infer<typeof BuyerFavorites>;
