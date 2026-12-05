import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import {
  isVectorStoreConfigured,
  searchPortfolioChunks,
} from "@/features/rag/vector-store";
import { RagSearchResult } from "@/features/rag/types";

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

interface SuggestedAction {
  type: "navigate" | "none";
  target?: string;
  message?: string;
}

export interface ChatSource {
  title: string;
  section?: string;
  routeTarget: string;
  sourceType: string;
}

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const LEGACY_TARGET_TO_ROUTE: Record<string, string> = {
  about: "/",
  resume: "/resume",
  skills: "/skills",
  projects: "/projects",
  workExperience: "/resume?filter=workExperience",
  experience: "/resume?filter=experience",
  education: "/resume?filter=education",
  award: "/resume?filter=award",
  certificate: "/resume?filter=certificate",
};

function normalizeRouteTarget(target?: string): string | undefined {
  if (!target) return undefined;
  const trimmed = target.trim();
  if (trimmed in LEGACY_TARGET_TO_ROUTE) {
    return LEGACY_TARGET_TO_ROUTE[trimmed];
  }
  if (trimmed.startsWith("/")) {
    return trimmed;
  }
  return undefined;
}

function formatRetrievedContext(results: RagSearchResult[]): string {
  if (results.length === 0) {
    return "검색된 관련 포트폴리오 문서가 없습니다.";
  }

  return results
    .map((item, idx) => {
      const sectionLabel = item.metadata.section
        ? ` > ${item.metadata.section}`
        : "";
      return [
        `[문서 ${idx + 1}] (출처: ${item.metadata.title}${sectionLabel} | 경로: ${item.metadata.routeTarget} | 유사도: ${item.score.toFixed(2)})`,
        item.content,
      ].join("\n");
    })
    .join("\n\n---\n\n");
}

function extractUniqueSources(results: RagSearchResult[]): ChatSource[] {
  const seen = new Set<string>();
  const sources: ChatSource[] = [];

  for (const item of results) {
    const key = `${item.metadata.routeTarget}::${item.metadata.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({
      title: item.metadata.title,
      section: item.metadata.section,
      routeTarget: item.metadata.routeTarget,
      sourceType: item.metadata.sourceType,
    });
    if (sources.length >= 3) break;
  }

  return sources;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const conversationHistory: ConversationMessage[] = Array.isArray(
      body?.conversationHistory
    )
      ? body.conversationHistory
          .filter(
            (msg: unknown): msg is ConversationMessage =>
              Boolean(msg) &&
              typeof msg === "object" &&
              ((msg as ConversationMessage).role === "user" ||
                (msg as ConversationMessage).role === "assistant") &&
              typeof (msg as ConversationMessage).content === "string"
          )
          .slice(-6)
      : [];

    if (!message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    if (!isVectorStoreConfigured()) {
      return NextResponse.json(
        {
          text: "현재 벡터 검색 저장소(Upstash Vector)가 설정되지 않았습니다. 환경 변수 설정 및 RAG 동기화(/api/rag/sync) 후 다시 시도해 주세요.",
          suggestedAction: { type: "none" },
          sources: [],
        },
        { status: 503 }
      );
    }

    // 1. Upstash Vector(내장 bge-m3 임베딩)로 관련 포트폴리오 청크 검색
    const retrievedChunks = await searchPortfolioChunks(message, 6, 0.55);
    const ragContext = formatRetrievedContext(retrievedChunks);
    const sources = extractUniqueSources(retrievedChunks);

    // 2. 검색된 컨텍스트만 시스템 프롬프트에 주입
    const messages = [
      {
        role: "system" as const,
        content: `당신은 개발자 Kim Chang Ju(김창주)의 포트폴리오 RAG 어시스턴트입니다.
아래 벡터 검색을 통해 추출된 포트폴리오 문서 컨텍스트만을 근거로 사용자의 질문에 친절하고 정확하게 답변하세요.

[검색된 포트폴리오 컨텍스트]
${ragContext}

답변 규칙:
1. 제공된 컨텍스트에 있는 사실(프로젝트 상세 내용, 트러블슈팅, 기술 스택, 경력, 대외활동, 학력, 수상, 자격증 등)을 기반으로 구체적으로 답변하세요.
2. 컨텍스트에 없는 내용을 추측하거나 지어내지 마세요. 정보가 부족하면 솔직히 안내하고 관련 섹션(프로젝트, 기술 스택, 이력 등)을 살펴보도록 권유하세요.
3. 출력 형식은 오직 유효한 JSON 객체만 반환하세요. 마크다운 코드블록(\`\`\`)을 포함하지 마세요.

출력 JSON 스키마:
{
  "text": "답변 텍스트",
  "suggestedAction": {
    "type": "navigate" | "none",
    "target": "/" | "/resume" | "/resume?filter=workExperience" | "/resume?filter=experience" | "/resume?filter=education" | "/resume?filter=award" | "/resume?filter=certificate" | "/skills" | "/projects" | "/projects/<projectId>",
    "message": "버튼에 표시할 짧은 안내 문구 (예: PlatePay 프로젝트 자세히 보기)"
  }
}

suggestedAction 지정 가이드:
- 특정 프로젝트에 대한 질문이고 컨텍스트에 해당 프로젝트 경로(/projects/<id>)가 있으면 그 경로를 target으로 지정하세요.
- 프로젝트 전반 질문: "/projects"
- 기술 스택 질문: "/skills"
- 실무 경력 질문: "/resume?filter=workExperience"
- 대외활동/동아리/경험 질문: "/resume?filter=experience"
- 학력 질문: "/resume?filter=education"
- 수상 내역 질문: "/resume?filter=award"
- 자격증 질문: "/resume?filter=certificate"
- 자기소개/연락처 질문: "/"
- 일반/모호한 질문: { "type": "none" }`,
      },
      ...conversationHistory.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
      {
        role: "user" as const,
        content: message,
      },
    ];

    const completion = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages,
      temperature: 0.4,
      max_completion_tokens: 1024,
    });

    let responseText = completion.choices[0]?.message?.content || "{}";
    responseText = responseText.trim();
    if (responseText.startsWith("```json")) {
      responseText = responseText.substring(7);
    } else if (responseText.startsWith("```")) {
      responseText = responseText.substring(3);
    }
    if (responseText.endsWith("```")) {
      responseText = responseText.substring(0, responseText.length - 3);
    }
    responseText = responseText.trim();

    let parsed: { text?: string; suggestedAction?: SuggestedAction | null };
    try {
      parsed = JSON.parse(responseText);
    } catch {
      parsed = { text: responseText, suggestedAction: null };
    }

    let suggestedAction: SuggestedAction | null = null;
    if (parsed.suggestedAction?.type === "navigate") {
      const normalizedTarget = normalizeRouteTarget(parsed.suggestedAction.target);
      if (normalizedTarget) {
        suggestedAction = {
          type: "navigate",
          target: normalizedTarget,
          message: parsed.suggestedAction.message,
        };
      }
    }

    return NextResponse.json({
      text: parsed.text || "죄송합니다. 응답을 가져오는 데 실패했습니다.",
      suggestedAction,
      sources,
    });
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
