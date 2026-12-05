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

interface ParsedAssistantResponse {
  text?: string;
  isInScope?: boolean;
  usedDocIndices?: number[];
  suggestedAction?: SuggestedAction | null;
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

function extractUniqueSources(
  results: RagSearchResult[],
  usedDocIndices?: number[]
): ChatSource[] {
  let targetResults = results;

  if (Array.isArray(usedDocIndices) && usedDocIndices.length > 0) {
    const picked = usedDocIndices
      .map((oneBasedIdx) => results[oneBasedIdx - 1])
      .filter((item): item is RagSearchResult => Boolean(item));
    if (picked.length > 0) {
      targetResults = picked;
    }
  }

  const seen = new Set<string>();
  const sources: ChatSource[] = [];

  for (const item of targetResults) {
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

    // 1. Upstash Vector로 관련 포트폴리오 청크 검색
    const retrievedChunks = await searchPortfolioChunks(message, 6, 0.5);
    const ragContext = formatRetrievedContext(retrievedChunks);

    // 2. 검색된 문서만 시스템 프롬프트에 주입
    const messages = [
      {
        role: "system" as const,
        content: `당신은 이 포트폴리오 웹사이트의 안내 전용 AI 어시스턴트입니다.
아래 검색된 포트폴리오 문서를 근거로 사용자의 질문에 친절하고 정확하게 답변하세요.

[검색된 포트폴리오 문서]
${ragContext}

답변 규칙:
1. 포트폴리오 관련 질문(진행한 프로젝트, 구현 상세, 트러블슈팅, 기술 스택, 실무 경력, 대외활동, 학력, 수상 내역, 자격증, 개발 철학, 연락처 등)에만 답변하세요.
2. 포트폴리오와 무관한 일반 질문(현재 시간, 날씨, 뉴스, 일상 잡담, 포트폴리오와 무관한 일반 지식이나 코딩 문제 등)에는 반드시 isInScope를 false로 설정하고, 자연스럽고 정중하게 안내하세요.
   - "컨텍스트에 없다", "제공된 문서에 없다", "벡터 검색" 같은 내부 개발 용어를 절대 사용하지 마세요.
   - 자연스러운 거절 예시: "저는 포트폴리오 안내 전용 어시스턴트라서 현재 시간 같은 일반 정보는 안내해 드리기 어렵습니다. 대신 진행한 프로젝트, 기술 스택, 경력이나 문제 해결 경험에 대해 물어봐 주시면 자세히 알려드릴게요!"
3. 사용자가 이름을 직접 물어본 경우가 아니라면, 답변이나 거절 문구에서 개발자의 실명이나 이름을 직접 언급하지 마세요. ("포트폴리오", "이 사이트", "개발자" 등으로 자연스럽게 표현하세요.)
4. 포트폴리오 관련 질문이지만 검색된 문서에 세부 내용이 부족한 경우, 내용을 지어내지 말고 솔직히 안내한 뒤 관련 섹션(프로젝트, 이력, 기술 스택)을 확인하도록 권유하세요.
5. 출력 형식은 오직 유효한 JSON 객체만 반환하세요. 마크다운 코드블록(\`\`\`)을 포함하지 마세요.

출력 JSON 스키마:
{
  "text": "사용자에게 보여줄 자연스러운 한국어 답변",
  "isInScope": true | false,
  "usedDocIndices": [1, 2],
  "suggestedAction": {
    "type": "navigate" | "none",
    "target": "/" | "/resume" | "/resume?filter=workExperience" | "/resume?filter=experience" | "/resume?filter=education" | "/resume?filter=award" | "/resume?filter=certificate" | "/skills" | "/projects" | "/projects/<projectId>",
    "message": "버튼에 표시할 짧은 안내 문구 (예: PlatePay 프로젝트 자세히 보기)"
  }
}

필드 지정 가이드:
- isInScope: 포트폴리오와 관련된 질문이고 위 문서를 바탕으로 답변했다면 true, 포트폴리오와 무관한 질문(시간/날씨/잡담 등)이거나 답변할 수 없어 거절했다면 false.
- usedDocIndices: isInScope가 true일 때 실제 답변 근거로 사용한 [문서 N]의 번호 배열(최대 3개). isInScope가 false이면 빈 배열 [].
- suggestedAction:
  - isInScope가 false이면 반드시 { "type": "none" }.
  - 특정 프로젝트 질문이고 문서에 경로(/projects/<id>)가 있으면 해당 경로 지정.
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

    let parsed: ParsedAssistantResponse;
    try {
      parsed = JSON.parse(responseText) as ParsedAssistantResponse;
    } catch {
      parsed = { text: responseText, isInScope: false, suggestedAction: null };
    }

    const isInScope = parsed.isInScope !== false && retrievedChunks.length > 0;

    let suggestedAction: SuggestedAction | null = null;
    if (isInScope && parsed.suggestedAction?.type === "navigate") {
      const normalizedTarget = normalizeRouteTarget(parsed.suggestedAction.target);
      if (normalizedTarget) {
        suggestedAction = {
          type: "navigate",
          target: normalizedTarget,
          message: parsed.suggestedAction.message,
        };
      }
    }

    const sources = isInScope
      ? extractUniqueSources(retrievedChunks, parsed.usedDocIndices)
      : [];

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
