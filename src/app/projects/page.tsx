import { getProjects } from "@/features/common/lib/notion";
import ProjectsGalleryClient from "@/features/projects/components/ProjectsGalleryClient";

// ISR: 50분마다 재검증
export const revalidate = 3000;

export default async function ProjectsPage() {
  const projects = await getProjects();

  return <ProjectsGalleryClient projects={projects} />;
}
