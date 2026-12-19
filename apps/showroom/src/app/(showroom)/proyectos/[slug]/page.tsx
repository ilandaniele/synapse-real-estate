import { ProjectPage } from "@/components/project/ProjectPage";

export default async function ProjectRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProjectPage slug={slug} />;
}
