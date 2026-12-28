import type { ReactNode } from "react";
import { sectionMetadata } from "@/lib/metadata";

export const generateMetadata = sectionMetadata((t) => t.contact.valuationTitle);

export default function SectionLayout({ children }: { children: ReactNode }) {
  return children;
}
