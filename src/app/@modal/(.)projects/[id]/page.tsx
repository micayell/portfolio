import { notFound } from "next/navigation";
import { getPageContent, getProject } from "@/features/common/lib/notion";
import ProjectModalRoute from "@/features/projects/components/ProjectModalRoute";

// ISR: 50분마다 재검증
export const revalidate = 3000;

export default async function InterceptedProjectModalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) return notFound();

  const blocks = project.pageId
    ? await getPageContent(project.pageId)
    : [];

  return <ProjectModalRoute project={{ ...project, blocks }} />;
}
