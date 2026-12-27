import { and, eq, inArray, notLike } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { developments, organizationMemberships, reservations, units, users, type Db } from "@synapse/db";
import { can, ROLES } from "@synapse/domain";
import { leadAlertEmail, reservationAlertEmail, type LeadAlert } from "./emails";
import type { MailMessage } from "./mailer";

const ALERTED_ROLES = ROLES.filter((role) => can(role, "lead:read"));
/** The demo accounts use addresses ending in .local, which no mail server can deliver. */
const UNDELIVERABLE = "%.local";

async function salesTeamEmails(db: Db, organizationId: string): Promise<string[]> {
  const members = await db
    .select({ email: users.email })
    .from(organizationMemberships)
    .innerJoin(users, eq(users.id, organizationMemberships.userId))
    .where(
      and(
        eq(organizationMemberships.organizationId, organizationId),
        inArray(organizationMemberships.role, ALERTED_ROLES),
        notLike(users.email, UNDELIVERABLE),
      ),
    );
  return members.map((member) => member.email);
}

async function alertSalesTeam(app: FastifyInstance, organizationId: string, compose: (to: string) => MailMessage) {
  const mailer = app.mailer;
  if (!mailer) return;
  const recipients = await salesTeamEmails(app.db, organizationId);
  const results = await Promise.allSettled(recipients.map((to) => mailer.send(compose(to))));
  for (const result of results) {
    if (result.status === "rejected") app.log.error({ err: result.reason }, "sales alert email failed");
  }
}

/** Runs after the response is decided: a mail problem never affects the visitor. */
function inBackground(app: FastifyInstance, alert: Promise<void>) {
  alert.catch((err: unknown) => app.log.error({ err }, "sales alert failed"));
}

export function alertNewLead(app: FastifyInstance, organizationId: string, lead: LeadAlert) {
  const link = `${app.config.adminPublicUrl}/leads`;
  inBackground(app, alertSalesTeam(app, organizationId, (to) => leadAlertEmail(to, lead, link)));
}

async function sendReservationAlert(app: FastifyInstance, reservationId: string) {
  const [found] = await app.db
    .select({
      organizationId: reservations.organizationId,
      status: reservations.status,
      name: reservations.name,
      email: reservations.email,
      phone: reservations.phone,
      depositAmount: reservations.depositAmount,
      currency: reservations.currency,
      unitCode: units.code,
      developmentName: developments.name,
    })
    .from(reservations)
    .innerJoin(units, eq(units.id, reservations.unitId))
    .innerJoin(developments, eq(developments.id, reservations.developmentId))
    .where(eq(reservations.id, reservationId));
  if (!found) return;
  const link = `${app.config.adminPublicUrl}/reservations`;
  await alertSalesTeam(app, found.organizationId, (to) => reservationAlertEmail(to, found, link));
}

export function alertPaidReservation(app: FastifyInstance, reservationId: string) {
  inBackground(app, sendReservationAlert(app, reservationId));
}
