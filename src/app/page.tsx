import { getResumeData } from "@/features/common/lib/notion";
import HomeClient from "@/features/home/components/HomeClient";

// ISR: 50분마다 재검증
export const revalidate = 3000;

export default async function Home() {
  const resumeData = await getResumeData();

  return <HomeClient profileImageUrl={resumeData.profileImageUrl} />;
}
