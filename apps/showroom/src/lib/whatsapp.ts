/** wa.me chat link for an E.164 number ("+5491155550000"), with the message pre-filled. */
export function whatsappLink(number: string, message: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

const PROJECT_PATH = /^\/(?:proyectos\/[^/]+|unidades|tour|reservar|masterplan)/;

/** Whether the page belongs to one project, so the chat should be about it rather than the company. */
export const isProjectPath = (pathname: string) => PROJECT_PATH.test(pathname);

const UNIT_PATH = /^\/(?:unidades|tour|reservar)\/([^/]+)/;

interface NamedUnit {
  slug: string;
  code: string;
  name: string;
}

/** Name of the unit the visitor is looking at: from a unit, tour or reservation URL, or the masterplan selection. */
export function currentUnitName(units: readonly NamedUnit[], pathname: string, selectedCode: string | null): string | undefined {
  const slug = UNIT_PATH.exec(pathname)?.[1];
  if (slug) return units.find((u) => u.slug === slug)?.name;
  if (pathname === "/masterplan" && selectedCode) return units.find((u) => u.code === selectedCode)?.name;
  return undefined;
}
