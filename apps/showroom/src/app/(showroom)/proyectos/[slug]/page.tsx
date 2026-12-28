import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectPage } from "@/components/project/ProjectPage";
import { developmentMetadata } from "@/lib/metadata";
import { getManifest } from "@/lib/server-data";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return developmentMetadata(slug, (name) => ({ title: name, path: `/proyectos/${slug}` }));
}

export default async function ProjectRoute({ params }: Props) {
  const { slug } = await params;
  if ((await getManifest(slug)) === null) notFound();
  return <ProjectPage slug={slug} />;
}
