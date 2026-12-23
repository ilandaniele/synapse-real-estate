import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SYNAPSE_FONTS } from "./fonts";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Synapse · Backoffice",
  description: "Panel administrativo del showroom inmobiliario: desarrollos, unidades, escenas 360, leads y activos.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={SYNAPSE_FONTS}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
