import type { Metadata } from "next";
import { MasterplanRoute } from "@/components/MasterplanView";
import { DEVELOPMENT_SLUG } from "@/lib/config";
import { developmentMetadata, requestedDevelopment, type SearchParams } from "@/lib/metadata";
import { projectPath } from "@/lib/share-text";

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const slug = (await requestedDevelopment(searchParams)) ?? DEVELOPMENT_SLUG;
  return developmentMetadata(slug, (name) => ({ title: `Masterplan · ${name}`, path: projectPath("/masterplan", slug, DEVELOPMENT_SLUG) }));
}

export default function MasterplanPage() {
  return <MasterplanRoute />;
}
