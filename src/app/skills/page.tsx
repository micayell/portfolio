import type { Metadata } from "next";
import { getResumeData } from "@/features/common/lib/notion";
import Skills from "@/features/skills/components/Skills";

// ISR: 50분마다 재검증
export const revalidate = 3000;

export const metadata: Metadata = {
  title: "Skills | CJ's Portfolio",
  description: "개발자 김창주의 기술 스택과 분야별 역량입니다.",
};

export default async function SkillsPage() {
  const resumeData = await getResumeData();

  return (
    <div className="max-w-5xl mx-auto px-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Skills skills={resumeData.skills} />
    </div>
  );
}
