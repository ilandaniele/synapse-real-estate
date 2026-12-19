import type { Organization } from "@synapse/contracts";
import type { SiteFont } from "@synapse/domain";

const FONT_STACKS: Record<SiteFont, string> = {
  system: "var(--font-system)",
  inter: "var(--font-inter), var(--font-system)",
  montserrat: "var(--font-montserrat), var(--font-system)",
  poppins: "var(--font-poppins), var(--font-system)",
  playfair: "var(--font-playfair), Georgia, serif",
  lora: "var(--font-lora), Georgia, serif",
  verdana: "Verdana, Geneva, Tahoma, sans-serif",
};

/** CSS custom properties that apply the organization's colors and fonts to the whole site. */
export function themeVariables(organization: Organization): Record<string, string> {
  return {
    "--color-brand": organization.brandColor,
    "--color-accent": organization.accentColor,
    "--font-heading": FONT_STACKS[organization.headingFont],
    "--font-sans": FONT_STACKS[organization.bodyFont],
  };
}
