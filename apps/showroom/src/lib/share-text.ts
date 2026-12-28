import type { DevelopmentManifest, Unit } from "@synapse/contracts";

const MAX_DESCRIPTION = 200;

/** Joins the texts into one description and cuts it at a word, the length link previews show. */
export function shareDescription(...texts: string[]): string {
  const text = texts
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (/[.!?…]$/.test(part) ? part : `${part}.`))
    .join(" ");
  if (text.length <= MAX_DESCRIPTION) return text;
  return `${text.slice(0, MAX_DESCRIPTION - 1).replace(/[\s.,;:]+\S*$/, "")}…`;
}

/** The unit's own photo, or its project's cover when it has none. */
export function unitPhoto({ gallery, development }: Pick<DevelopmentManifest, "gallery" | "development">, unit: Pick<Unit, "id">): string | null {
  const own = gallery.filter((item) => item.unitId === unit.id).sort((a, b) => a.sortOrder - b.sortOrder);
  return own[0]?.imageUrl ?? development.heroImageUrl;
}

/** `path` naming its project, except for the main one, whose links work without it. */
export function projectPath(path: string, developmentSlug: string, mainDevelopment: string): string {
  return developmentSlug === mainDevelopment ? path : `${path}?proyecto=${developmentSlug}`;
}
