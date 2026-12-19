import { headers } from "next/headers";
import { SynapseFeatures } from "@/components/synapse/SynapseFeatures";
import { SynapseFooter } from "@/components/synapse/SynapseFooter";
import { SynapseHeader } from "@/components/synapse/SynapseHeader";
import { SynapseHero } from "@/components/synapse/SynapseHero";
import { SynapseSales } from "@/components/synapse/SynapseSales";
import { siteLinks } from "@/lib/synapse-site";

export default async function SynapsePage() {
  const { adminUrl, showroomUrl } = siteLinks((await headers()).get("host"));
  return (
    <>
      <SynapseHeader adminUrl={adminUrl} />
      <main>
        <SynapseHero showroomUrl={showroomUrl} />
        <SynapseFeatures />
        <SynapseSales />
      </main>
      <SynapseFooter adminUrl={adminUrl} />
    </>
  );
}
