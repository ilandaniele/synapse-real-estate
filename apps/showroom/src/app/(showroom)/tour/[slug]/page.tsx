import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TourRoute } from "@/components/TourView";
import { requestedDevelopment, unitMetadata, type SearchParams } from "@/lib/metadata";
import { getPublishedUnit } from "@/lib/server-data";

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  return unitMetadata(slug, searchParams, (name, t) => ({ title: `${t.common.tour360}: ${name}`, path: `/tour/${slug}` }));
}

export default async function TourPage({ params, searchParams }: Props) {
  const { slug } = await params;
  if ((await getPublishedUnit(slug, await requestedDevelopment(searchParams))) === null) notFound();
  return <TourRoute slug={slug} />;
}
