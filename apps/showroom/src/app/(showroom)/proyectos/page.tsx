import { PortfolioView } from "@/components/PortfolioView";
import { sectionMetadata } from "@/lib/metadata";

export const generateMetadata = sectionMetadata((t) => t.header.nav.proyectos);

export default function PortfolioPage() {
  return <PortfolioView />;
}
