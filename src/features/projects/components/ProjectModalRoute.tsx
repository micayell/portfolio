"use client";

import { useEffect, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import ProjectModal from "@/features/projects/components/ProjectModal";
import { Project } from "@/features/projects/types/project";

interface ProjectModalRouteProps {
  project: Project;
}

export default function ProjectModalRoute({ project }: ProjectModalRouteProps) {
  const router = useRouter();
  const pathname = usePathname();

  const handleClose = useCallback(() => {
    router.back();
  }, [router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleClose]);

  if (!pathname.startsWith("/projects/")) {
    return null;
  }

  return <ProjectModal project={project} onClose={handleClose} />;
}
