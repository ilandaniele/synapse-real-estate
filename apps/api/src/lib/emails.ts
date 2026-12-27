import type { ReservationStatus, Role } from "@synapse/domain";
import type { LeadInput, SalesInquiryInput } from "@synapse/contracts";
import type { MailMessage } from "./mailer";

/** The token goes in the fragment so it never reaches server logs or Referer headers. */
export const tokenLink = (adminUrl: string, page: string, token: string) => `${adminUrl}/${page}#token=${token}`;

export function invitationEmail(to: string, organizationName: string, role: Role, link: string): MailMessage {
  return {
    to,
    subject: `Invitación a ${organizationName}`,
    text: [
      `Te invitaron a unirte a ${organizationName} con el rol ${role}.`,
      "",
      `Creá tu cuenta en: ${link}`,
      "",
      "El enlace vence en 7 días. Si no esperabas esta invitación, ignorá este correo.",
    ].join("\n"),
  };
}

export function passwordResetEmail(to: string, link: string): MailMessage {
  return {
    to,
    subject: "Restablecer contraseña",
    text: [
      "Recibimos un pedido para restablecer tu contraseña.",
      "",
      `Elegí una nueva en: ${link}`,
      "",
      "El enlace vence en 1 hora y sirve una sola vez. Si no lo pediste, ignorá este correo.",
    ].join("\n"),
  };
}

export function salesInquiryEmail(to: string, inquiry: Pick<SalesInquiryInput, "name" | "company" | "email" | "phone" | "profile" | "message">): MailMessage {
  return {
    to,
    subject: `Nueva consulta de ${inquiry.company}`,
    text: [
      `Nombre: ${inquiry.name}`,
      `Empresa: ${inquiry.company}`,
      `Rubro: ${inquiry.profile ?? "sin indicar"}`,
      `Email: ${inquiry.email}`,
      `Teléfono: ${inquiry.phone}`,
      "",
      inquiry.message || "(sin mensaje)",
    ].join("\n"),
  };
}

export interface LeadAlert extends Pick<LeadInput, "name" | "email" | "phone" | "message" | "valuation"> {
  developmentName: string;
  unitCode: string | null;
}

export function leadAlertEmail(to: string, lead: LeadAlert, link: string): MailMessage {
  const { valuation } = lead;
  return {
    to,
    subject: `${valuation ? "Nuevo pedido de cotización" : "Nueva consulta"} en ${lead.developmentName}`,
    text: [
      `Nombre: ${lead.name}`,
      `Email: ${lead.email}`,
      `Teléfono: ${lead.phone || "sin indicar"}`,
      ...(lead.unitCode ? [`Unidad: ${lead.unitCode}`] : []),
      ...(valuation ? [`Propiedad a cotizar: ${valuation.address}, ${valuation.area} m²`] : []),
      "",
      lead.message || "(sin mensaje)",
      "",
      `Verla en el panel: ${link}`,
    ].join("\n"),
  };
}

export interface ReservationAlert {
  status: ReservationStatus;
  name: string;
  email: string;
  phone: string | null;
  depositAmount: string;
  currency: string;
  unitCode: string;
  developmentName: string;
}

/** A FAILED reservation gets here only when the deposit was paid after someone else took the unit. */
export function reservationAlertEmail(to: string, reservation: ReservationAlert, link: string): MailMessage {
  const needsRefund = reservation.status === "FAILED";
  const { unitCode, developmentName } = reservation;
  return {
    to,
    subject: needsRefund ? `Devolver seña: ${unitCode} ya no estaba disponible` : `Nueva reserva pagada: ${unitCode} en ${developmentName}`,
    text: [
      needsRefund
        ? `Se pagó una seña por ${unitCode} (${developmentName}), pero la unidad ya no estaba disponible. Hay que devolver el dinero desde Stripe.`
        : `Se pagó la seña de ${unitCode} (${developmentName}). La unidad ya figura como reservada.`,
      "",
      `Nombre: ${reservation.name}`,
      `Email: ${reservation.email}`,
      `Teléfono: ${reservation.phone || "sin indicar"}`,
      `Seña: ${reservation.currency} ${reservation.depositAmount}`,
      "",
      `Verla en el panel: ${link}`,
    ].join("\n"),
  };
}
