import { profile } from "@/features/about/data/about";
import { CustomBlock, DescriptionItem, ParsedResume } from "@/features/common/lib/notion";
import { Project } from "@/features/projects/types/project";
import { RagDocumentChunk } from "@/features/rag/types";

const MAX_CHUNK_CHARS = 900;
const CHUNK_OVERLAP_CHARS = 120;

function extractRichText(richText?: Array<{ plain_text?: string }>): string {
  if (!Array.isArray(richText)) return "";
  return richText.map((item) => item.plain_text ?? "").join("").trim();
}

function blockToMarkdownLine(block: CustomBlock): string {
  const type = block.type as string;
  const depth = block.depth ?? 0;
  const indent = depth > 0 ? "  ".repeat(depth) : "";
  const raw = (block as Record<string, unknown>)[type] as
    | {
        rich_text?: Array<{ plain_text?: string }>;
        caption?: Array<{ plain_text?: string }>;
        cells?: Array<Array<{ plain_text?: string }>>;
      }
    | undefined;

  switch (type) {
    case "heading_1": {
      const text = extractRichText(raw?.rich_text);
      return text ? `# ${text}` : "";
    }
    case "heading_2": {
      const text = extractRichText(raw?.rich_text);
      return text ? `## ${text}` : "";
    }
    case "heading_3": {
      const text = extractRichText(raw?.rich_text);
      return text ? `### ${text}` : "";
    }
    case "paragraph": {
      const text = extractRichText(raw?.rich_text);
      return text ? `${indent}${text}` : "";
    }
    case "bulleted_list_item": {
      const text = extractRichText(raw?.rich_text);
      return text ? `${indent}- ${text}` : "";
    }
    case "numbered_list_item": {
      const text = extractRichText(raw?.rich_text);
      return text ? `${indent}1. ${text}` : "";
    }
    case "quote":
    case "callout": {
      const text = extractRichText(raw?.rich_text);
      return text ? `${indent}> ${text}` : "";
    }
    case "code": {
      const text = extractRichText(raw?.rich_text);
      return text ? `${indent}\`\`\`\n${text}\n\`\`\`` : "";
    }
    case "image": {
      const caption = extractRichText(raw?.caption);
      return caption ? `${indent}[이미지 설명: ${caption}]` : "";
    }
    case "table": {
      if (!Array.isArray(block.children)) return "";
      const rows = block.children
        .map((row) => {
          if (row.type !== "table_row") return "";
          const tr = (row as Record<string, unknown>).table_row as
            | { cells?: Array<Array<{ plain_text?: string }>> }
            | undefined;
          if (!tr?.cells) return "";
          const cellTexts = tr.cells.map((cell) => extractRichText(cell)).filter(Boolean);
          return cellTexts.length > 0 ? `| ${cellTexts.join(" | ")} |` : "";
        })
        .filter(Boolean);
      return rows.join("\n");
    }
    default: {
      const text = extractRichText(raw?.rich_text);
      return text ? `${indent}${text}` : "";
    }
  }
}

function splitLongText(text: string, maxChars: number, overlapChars: number): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];

  const lines = trimmed.split("\n");
  const chunks: string[] = [];
  let current = "";

  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }

    if (current) {
      chunks.push(current.trim());
      const overlap = current.slice(-overlapChars).trim();
      current = overlap ? `${overlap}\n${line}` : line;
    } else {
      // Single line longer than maxChars: split cleanly by length
      let start = 0;
      while (start < line.length) {
        const end = Math.min(start + maxChars, line.length);
        chunks.push(line.slice(start, end).trim());
        if (end >= line.length) break;
        start = Math.max(end - overlapChars, start + 1);
      }
      current = "";
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

function formatDescItems(desc?: DescriptionItem[]): string {
  if (!desc || desc.length === 0) return "";
  return desc
    .map((item) => `${"  ".repeat(item.depth || 0)}- ${item.text}`)
    .join("\n");
}

function sanitizeIdPart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9가-힣_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "item";
}

function buildProfileChunks(): RagDocumentChunk[] {
  const content = [
    "[개발자 자기소개 및 프로필]",
    `이름: ${profile.name} (Kim Chang Ju / CJ)`,
    `직무: ${profile.role}`,
    `이메일: ${profile.email}`,
    `GitHub: ${profile.github}`,
    `Blog: ${profile.blog}`,
    `LinkedIn: ${profile.linkedin}`,
    "개발 철학 및 소개:",
    ...profile.description.map((line) => line.replace(/\*\*/g, "")),
  ].join("\n");

  return [
    {
      id: "profile-main",
      content,
      metadata: {
        sourceType: "profile",
        title: "개발자 프로필 & 자기소개",
        section: "about",
        routeTarget: "/",
      },
    },
  ];
}

function buildResumeChunks(resumeData: ParsedResume): RagDocumentChunk[] {
  const chunks: RagDocumentChunk[] = [];

  // 1. Skills: 전체 요약 + 카테고리별 청크
  const skillEntries = Object.entries(resumeData.skills || {});
  if (skillEntries.length > 0) {
    const summaryText = [
      "[전체 기술 스택(Skills) 요약]",
      ...skillEntries.map(([category, items]) => `- ${category}: ${items.join(", ")}`),
    ].join("\n");

    chunks.push({
      id: "skills-overview",
      content: summaryText,
      metadata: {
        sourceType: "skills",
        title: "전체 기술 스택 요약",
        section: "skills",
        routeTarget: "/skills",
      },
    });

    skillEntries.forEach(([category, items]) => {
      if (items.length === 0) return;
      chunks.push({
        id: `skills-cat-${sanitizeIdPart(category)}`,
        content: `[기술 스택 카테고리: ${category}]\n보유 기술: ${items.join(", ")}`,
        metadata: {
          sourceType: "skills",
          title: `기술 스택 - ${category}`,
          section: category,
          routeTarget: "/skills",
        },
      });
    });
  }

  // 2. Work Experience (실무 경력)
  if (resumeData.workExperience.length > 0) {
    const workSummary = [
      "[실무 경력(Work Experience) 전체 목록]",
      ...resumeData.workExperience.map((item) => {
        const desc = formatDescItems(item.desc);
        return `- ${item.title} (${item.period})${desc ? `\n${desc}` : ""}`;
      }),
    ].join("\n");

    splitLongText(workSummary, MAX_CHUNK_CHARS, CHUNK_OVERLAP_CHARS).forEach((part, idx) => {
      chunks.push({
        id: `work-experience-${idx}`,
        content: part,
        metadata: {
          sourceType: "workExperience",
          title: "실무 경력",
          section: "workExperience",
          routeTarget: "/resume?filter=workExperience",
        },
      });
    });
  }

  // 3. Other Experience (대외활동 / 동아리 / 교육 활동)
  if (resumeData.experience.length > 0) {
    const expSummary = [
      "[대외활동 및 경험(Experience) 목록]",
      ...resumeData.experience.map((item) => {
        const desc = formatDescItems(item.desc);
        const cat = item.category ? `[${item.category}] ` : "";
        return `- ${cat}${item.title} (${item.period})${desc ? `\n${desc}` : ""}`;
      }),
    ].join("\n");

    splitLongText(expSummary, MAX_CHUNK_CHARS, CHUNK_OVERLAP_CHARS).forEach((part, idx) => {
      chunks.push({
        id: `experience-${idx}`,
        content: part,
        metadata: {
          sourceType: "experience",
          title: "대외활동 및 경험",
          section: "experience",
          routeTarget: "/resume?filter=experience",
        },
      });
    });
  }

  // 4. Education (학력)
  if (resumeData.educations.length > 0) {
    const eduText = [
      "[학력(Education) 정보]",
      ...resumeData.educations.map((item) => {
        const desc = formatDescItems(item.desc);
        return `- ${item.school} (${item.period})${desc ? `\n${desc}` : ""}`;
      }),
    ].join("\n");

    chunks.push({
      id: "education-main",
      content: eduText,
      metadata: {
        sourceType: "education",
        title: "학력 정보",
        section: "education",
        routeTarget: "/resume?filter=education",
      },
    });
  }

  // 5. Awards (수상 내역)
  if (resumeData.awards.length > 0) {
    const awardsText = [
      "[수상 내역(Awards)]",
      ...resumeData.awards.map(
        (item) => `- ${item.title} (${item.date})${item.org ? ` - 주관: ${item.org}` : ""}`
      ),
    ].join("\n");

    chunks.push({
      id: "awards-main",
      content: awardsText,
      metadata: {
        sourceType: "award",
        title: "수상 내역",
        section: "award",
        routeTarget: "/resume?filter=award",
      },
    });
  }

  // 6. Certificates (자격증)
  if (resumeData.certificates.length > 0) {
    const certsText = [
      "[자격증(Certificates)]",
      ...resumeData.certificates.map(
        (item) => `- ${item.title} (${item.date})${item.org ? ` - 발급: ${item.org}` : ""}`
      ),
    ].join("\n");

    chunks.push({
      id: "certificates-main",
      content: certsText,
      metadata: {
        sourceType: "certificate",
        title: "자격증",
        section: "certificate",
        routeTarget: "/resume?filter=certificate",
      },
    });
  }

  return chunks;
}

function buildProjectChunks(projects: Project[]): RagDocumentChunk[] {
  const chunks: RagDocumentChunk[] = [];
  if (projects.length === 0) return chunks;

  // 1. 전체 프로젝트 카탈로그 요약 청크 ("어떤 프로젝트 했어?" 대응)
  const catalogLines = projects.map((p) => {
    const awardTag = p.award ? ` | 수상: ${p.award}` : "";
    const periodTag = p.overview.period ? ` | 기간: ${p.overview.period}` : "";
    const tags = p.tags.length > 0 ? ` | 기술: ${p.tags.join(", ")}` : "";
    return `- ${p.title} (ID: ${p.id}): ${p.description}${periodTag}${awardTag}${tags}`;
  });

  chunks.push({
    id: "projects-catalog",
    content: `[Kim Chang Ju의 전체 프로젝트 목록 (총 ${projects.length}개)]\n${catalogLines.join("\n")}`,
    metadata: {
      sourceType: "projects_overview",
      title: "전체 프로젝트 목록",
      section: "projects",
      routeTarget: "/projects",
    },
  });

  // 2. 프로젝트별 메타데이터 + 본문 블록 섹션 청크
  for (const project of projects) {
    const routeTarget = `/projects/${project.id}`;
    const safeProjectId = sanitizeIdPart(project.id);

    const overviewLines = [
      `[프로젝트 개요: ${project.title}]`,
      `프로젝트 ID: ${project.id}`,
      `설명: ${project.description}`,
      project.award ? `수상 내역: ${project.award}` : "",
      project.overview.period ? `진행 기간: ${project.overview.period}` : "",
      project.overview.role ? `담당 역할: ${project.overview.role}` : "",
      project.overview.members ? `팀 구성: ${project.overview.members}` : "",
      project.overview.goal && project.overview.goal !== project.description
        ? `목표: ${project.overview.goal}`
        : "",
      project.overview.background ? `배경: ${project.overview.background}` : "",
      project.tags.length > 0 ? `사용 기술 스택: ${project.tags.join(", ")}` : "",
      project.githubUrl ? `GitHub: ${project.githubUrl}` : "",
      project.demoUrl ? `Demo: ${project.demoUrl}` : "",
      project.figmaUrl ? `Figma: ${project.figmaUrl}` : "",
    ].filter(Boolean);

    chunks.push({
      id: `project-${safeProjectId}-overview`,
      content: overviewLines.join("\n"),
      metadata: {
        sourceType: "project",
        title: project.title,
        section: "개요",
        projectId: project.id,
        routeTarget,
        lastEditedTime: project.lastEditedTime,
      },
    });

    // 본문 블록을 heading 기준으로 섹션 분할
    const blocks = (project.blocks ?? []) as CustomBlock[];
    if (blocks.length === 0) continue;

    const sections: Array<{ heading: string; lines: string[] }> = [];
    let currentSection = { heading: "상세 내용", lines: [] as string[] };

    for (const block of blocks) {
      const type = block.type as string;
      const line = blockToMarkdownLine(block);
      if (!line) continue;

      if (type === "heading_1" || type === "heading_2" || type === "heading_3") {
        if (currentSection.lines.length > 0) {
          sections.push(currentSection);
        }
        const cleanHeading = line.replace(/^#+\s*/, "").trim();
        currentSection = { heading: cleanHeading || "상세 내용", lines: [] };
      } else {
        currentSection.lines.push(line);
      }
    }

    if (currentSection.lines.length > 0) {
      sections.push(currentSection);
    }

    let chunkIndex = 0;
    for (const section of sections) {
      const rawBody = section.lines.join("\n").trim();
      if (!rawBody) continue;

      const prefix = `[프로젝트: ${project.title} | 섹션: ${section.heading}]\n`;
      const parts = splitLongText(rawBody, MAX_CHUNK_CHARS - prefix.length, CHUNK_OVERLAP_CHARS);

      for (const part of parts) {
        chunks.push({
          id: `project-${safeProjectId}-sec-${chunkIndex}`,
          content: `${prefix}${part}`,
          metadata: {
            sourceType: "project",
            title: project.title,
            section: section.heading,
            projectId: project.id,
            routeTarget,
            lastEditedTime: project.lastEditedTime,
          },
        });
        chunkIndex++;
      }
    }
  }

  return chunks;
}

export function buildPortfolioChunks(
  projects: Project[],
  resumeData: ParsedResume
): RagDocumentChunk[] {
  return [
    ...buildProfileChunks(),
    ...buildResumeChunks(resumeData),
    ...buildProjectChunks(projects),
  ];
}
