"use client";

import { useSearchParams } from "next/navigation";
import Resume, { Category } from "@/features/resume/components/Resume";
import { ParsedResume } from "@/features/common/lib/notion";

const VALID_CATEGORIES: Category[] = [
  "all",
  "experience",
  "workExperience",
  "education",
  "award",
  "certificate",
];

function isValidCategory(value: string | null): value is Category {
  return value !== null && (VALID_CATEGORIES as string[]).includes(value);
}

export default function ResumeWithSearchParams({ data }: { data: ParsedResume }) {
  const searchParams = useSearchParams();
  const filterParam = searchParams.get("filter");
  const initialFilter: Category = isValidCategory(filterParam) ? filterParam : "all";

  return <Resume key={initialFilter} data={data} initialFilter={initialFilter} />;
}
