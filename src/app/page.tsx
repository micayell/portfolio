import type { Metadata } from "next";
import { getResumeData } from "@/features/common/lib/notion";
import HomeClient from "@/features/home/components/HomeClient";

// ISR: 50분마다 재검증
export const revalidate = 3000;

export const metadata: Metadata = {
  title: "About | CJ's Portfolio",
  description: "개발자 김창주의 자기소개 및 포트폴리오 AI 어시스턴트입니다.",
};

export default async function Home() {
  const resumeData = await getResumeData();

  return <HomeClient profileImageUrl={resumeData.profileImageUrl} />;
}
