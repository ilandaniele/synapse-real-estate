import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { SYNAPSE_FONTS } from "@/components/synapse/fonts";
import { SITE_URL } from "@/lib/config";
import { SYNAPSE_NAME } from "@/lib/synapse-site";
import "../../globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${SYNAPSE_NAME} | Comercialización inmobiliaria e inmersión 3D`,
  description:
    "Recorrido 3D inmersivo, ficha técnica completa y disponibilidad de unidades en un único enlace, para inmobiliarias, estudios de arquitectura e ingeniería y desarrolladoras.",
  openGraph: { type: "website", siteName: SYNAPSE_NAME, images: ["/synapse/compartir.jpg"] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#28292a" };

const HEADING_FONT = { "--font-heading": "var(--font-synapse-heading), var(--font-system)" } as CSSProperties;

export default function SynapseLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={SYNAPSE_FONTS}>
      <body className="antialiased">
        <div style={HEADING_FONT} className="min-h-dvh bg-syn-base font-[family-name:var(--font-synapse-sans)] text-white selection:bg-syn-ice selection:text-syn-deep">{children}</div>
      </body>
    </html>
  );
}
