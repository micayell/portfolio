import { Suspense } from "react";
import { getResumeData } from "@/features/common/lib/notion";
import Resume from "@/features/resume/components/Resume";
import ResumeWithSearchParams from "@/features/resume/components/ResumeWithSearchParams";

// ISR: 50분마다 재검증
export const revalidate = 3000;

export default async function ResumePage() {
  const resumeData = await getResumeData();

  return (
    <div className="max-w-5xl mx-auto px-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Suspense fallback={<Resume data={resumeData} initialFilter="all" />}>
        <ResumeWithSearchParams data={resumeData} />
      </Suspense>
    </div>
  );
}
