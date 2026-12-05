import { NextRequest, NextResponse } from "next/server";
import {
  isVectorStoreConfigured,
  syncPortfolioToVectorStore,
} from "@/features/rag/vector-store";

function isAuthorized(req: NextRequest): boolean {
  const secrets = [process.env.RAG_SYNC_SECRET, process.env.CRON_SECRET].filter(
    (s): s is string => Boolean(s)
  );
  if (secrets.length === 0) {
    // 개발 환경에서만 시크릿 미설정 시 허용, 프로덕션에서는 반드시 RAG_SYNC_SECRET 필요
    return process.env.NODE_ENV !== "production";
  }

  const authHeader = req.headers.get("authorization");
  const customHeader = req.headers.get("x-sync-secret");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  return secrets.some(
    (secret) => bearerToken === secret || customHeader === secret
  );
}

async function handleSync(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isVectorStoreConfigured()) {
    return NextResponse.json(
      {
        error:
          "Upstash Vector 환경 변수(UPSTASH_VECTOR_REST_URL, UPSTASH_VECTOR_REST_TOKEN)가 설정되지 않았습니다.",
      },
      { status: 500 }
    );
  }

  try {
    const summary = await syncPortfolioToVectorStore();
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    console.error("[RAG Sync Error]:", error);
    return NextResponse.json(
      {
        error: "RAG 동기화 중 오류가 발생했습니다.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleSync(req);
}

// Vercel Cron Job 연동 시 GET 요청으로 호출 가능
export async function GET(req: NextRequest) {
  return handleSync(req);
}
