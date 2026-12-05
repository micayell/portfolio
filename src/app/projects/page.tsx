import type { Metadata } from "next";
import { getProjects } from "@/features/common/lib/notion";
import ProjectsGalleryClient from "@/features/projects/components/ProjectsGalleryClient";

// ISR: 50분마다 재검증
export const revalidate = 3000;

export const metadata: Metadata = {
  title: "Projects | CJ's Portfolio",
  description: "개발자 김창주의 주요 프로젝트 3D 갤러리입니다.",
};

export default async function ProjectsPage() {
  const projects = await getProjects();

  return <ProjectsGalleryClient projects={projects} />;
}
