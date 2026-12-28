import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UnitSheetRoute } from "@/components/UnitSheet";
import { requestedDevelopment, unitMetadata, type SearchParams } from "@/lib/metadata";
import { getPublishedUnit } from "@/lib/server-data";

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  return unitMetadata(slug, searchParams, (name) => ({ title: name, path: `/unidades/${slug}` }));
}

export default async function UnitSheetPage({ params, searchParams }: Props) {
  const { slug } = await params;
  if ((await getPublishedUnit(slug, await requestedDevelopment(searchParams))) === null) notFound();
  return <UnitSheetRoute slug={slug} />;
}
