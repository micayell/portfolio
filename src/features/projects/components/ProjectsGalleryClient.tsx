"use client";

import { useRouter } from "next/navigation";
import GalleryScene from "@/features/projects/components/GalleryScene";
import { Project } from "@/features/projects/types/project";

interface ProjectsGalleryClientProps {
  projects: Project[];
}

export default function ProjectsGalleryClient({
  projects,
}: ProjectsGalleryClientProps) {
  const router = useRouter();

  const handleSelectProject = (project: Project) => {
    router.push(`/projects/${project.id}`, { scroll: false });
  };

  return (
    <section className="animate-in fade-in slide-in-from-bottom-4 duration-500 w-full">
      <div className="w-full h-[600px] md:h-[800px]">
        <GalleryScene
          projects={projects}
          onSelectProject={handleSelectProject}
        />
      </div>
    </section>
  );
}
