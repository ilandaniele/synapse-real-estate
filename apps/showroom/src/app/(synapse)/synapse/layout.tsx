import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { SYNAPSE_FONTS } from "@/components/synapse/fonts";
import "../../globals.css";

export const metadata: Metadata = {
  title: "Synapse Real Estate | Comercialización inmobiliaria e inmersión 3D",
  description:
    "Recorrido 3D inmersivo, ficha técnica completa y disponibilidad de unidades en un único enlace, para inmobiliarias, estudios de arquitectura e ingeniería y desarrolladoras.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#28292a" };

const HEADING_FONT = { "--font-heading": "var(--font-synapse-heading), var(--font-system)" } as CSSProperties;

export default function SynapseLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={SYNAPSE_FONTS}>
      <body className="antialiased">
        <div style={HEADING_FONT} className="min-h-dvh bg-[#28292a] font-[family-name:var(--font-synapse-sans)] text-white selection:bg-[#a7cbe4] selection:text-[#222324]">{children}</div>
      </body>
    </html>
  );
}
