export const SITE_FONTS = ["system", "inter", "montserrat", "poppins", "playfair", "lora", "verdana"] as const;
export type SiteFont = (typeof SITE_FONTS)[number];

export const SITE_FONT_LABELS: Record<SiteFont, string> = {
  system: "Sistema (Segoe UI / San Francisco)",
  inter: "Inter",
  montserrat: "Montserrat",
  poppins: "Poppins",
  playfair: "Playfair Display",
  lora: "Lora",
  verdana: "Verdana",
};
