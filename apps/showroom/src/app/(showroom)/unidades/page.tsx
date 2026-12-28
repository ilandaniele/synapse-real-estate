import { UnitsView } from "@/components/UnitsView";
import { sectionMetadata } from "@/lib/metadata";

export const generateMetadata = sectionMetadata((t) => t.units.title);

export default function UnitsPage() {
  return <UnitsView />;
}
