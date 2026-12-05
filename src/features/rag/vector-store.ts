import { Index } from "@upstash/vector";
import {
  fetchPageContentFresh,
  fetchProjectsFresh,
  fetchResumeDataFresh,
} from "@/features/common/lib/notion";
import { buildPortfolioChunks } from "@/features/rag/chunker";
import {
  RagChunkMetadata,
  RagDocumentChunk,
  RagSearchResult,
  RagSyncSummary,
} from "@/features/rag/types";

const UPSERT_BATCH_SIZE = 50;
const STAGGER_DELAY_MS = 400;

let cachedIndex: Index<RagChunkMetadata> | null = null;

export function isVectorStoreConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_VECTOR_REST_URL && process.env.UPSTASH_VECTOR_REST_TOKEN
  );
}

function getVectorIndex(): Index<RagChunkMetadata> {
  if (!isVectorStoreConfigured()) {
    throw new Error(
      "Missing UPSTASH_VECTOR_REST_URL or UPSTASH_VECTOR_REST_TOKEN environment variables."
    );
  }

  if (!cachedIndex) {
    cachedIndex = new Index<RagChunkMetadata>({
      url: process.env.UPSTASH_VECTOR_REST_URL!,
      token: process.env.UPSTASH_VECTOR_REST_TOKEN!,
    });
  }

  return cachedIndex;
}

async function listExistingVectorIds(index: Index<RagChunkMetadata>): Promise<string[]> {
  const existingIds: string[] = [];
  let cursor = "0";

  while (true) {
    const page = await index.range({
      cursor,
      limit: 100,
      includeMetadata: false,
      includeVectors: false,
      includeData: false,
    });

    for (const vec of page.vectors) {
      existingIds.push(String(vec.id));
    }

    if (!page.nextCursor || page.nextCursor === "0" || page.nextCursor === cursor) {
      break;
    }
    cursor = page.nextCursor;
  }

  return existingIds;
}

export async function syncPortfolioToVectorStore(): Promise<RagSyncSummary> {
  const startedAt = Date.now();
  const index = getVectorIndex();

  const [resumeData, projects] = await Promise.all([
    fetchResumeDataFresh(),
    fetchProjectsFresh(),
  ]);

  const projectsWithContent = await Promise.all(
    projects.map(async (project, idx) => {
      if (!project.pageId) return project;
      await new Promise((resolve) => setTimeout(resolve, idx * STAGGER_DELAY_MS));
      const blocks = await fetchPageContentFresh(project.pageId, project.id, true);
      return { ...project, blocks };
    })
  );

  const chunks: RagDocumentChunk[] = buildPortfolioChunks(projectsWithContent, resumeData);
  const newIdSet = new Set(chunks.map((c) => c.id));

  // 기존 ID 조회 후, 새 청크를 먼저 업서트하여 다운타임 없이 동기화
  const existingIds = await listExistingVectorIds(index);

  for (let i = 0; i < chunks.length; i += UPSERT_BATCH_SIZE) {
    const batch = chunks.slice(i, i + UPSERT_BATCH_SIZE);
    await index.upsert(
      batch.map((chunk) => ({
        id: chunk.id,
        data: chunk.content,
        metadata: chunk.metadata,
      }))
    );
  }

  // 삭제되었거나 분할 수가 줄어든 이전 청크 정리
  const staleIds = existingIds.filter((id) => !newIdSet.has(id));
  if (staleIds.length > 0) {
    for (let i = 0; i < staleIds.length; i += UPSERT_BATCH_SIZE) {
      await index.delete(staleIds.slice(i, i + UPSERT_BATCH_SIZE));
    }
  }

  const breakdown: Record<string, number> = {};
  for (const chunk of chunks) {
    const key = chunk.metadata.sourceType;
    breakdown[key] = (breakdown[key] || 0) + 1;
  }

  return {
    totalChunks: chunks.length,
    upsertedChunks: chunks.length,
    deletedStaleChunks: staleIds.length,
    durationMs: Date.now() - startedAt,
    breakdown,
  };
}

export async function searchPortfolioChunks(
  query: string,
  topK: number = 6,
  minScore: number = 0.55
): Promise<RagSearchResult[]> {
  const index = getVectorIndex();

  const rawResults = await index.query<RagChunkMetadata>({
    data: query,
    topK,
    includeMetadata: true,
    includeData: true,
  });

  const normalized: RagSearchResult[] = rawResults
    .filter((item) => Boolean(item.data) && Boolean(item.metadata))
    .map((item) => ({
      id: String(item.id),
      score: item.score,
      content: item.data ?? "",
      metadata: item.metadata!,
    }));

  if (normalized.length === 0) {
    return [];
  }

  // Hybrid(RRF) 인덱스는 점수 스케일이 매우 작음(~0.01~0.033) → 상위 점수 비율 기준으로 필터링
  const topScore = normalized[0].score;
  if (topScore <= 0.1) {
    const relativeCutoff = topScore * 0.5;
    const hybridFiltered = normalized.filter((item) => item.score >= relativeCutoff);
    return hybridFiltered.length > 0 ? hybridFiltered : normalized.slice(0, topK);
  }

  const filtered = normalized.filter((item) => item.score >= minScore);

  // 임계값에 근접한 결과(0.4 이상)만 폴백으로 허용하고, 명백한 무관 질문은 빈 배열 반환
  if (filtered.length > 0) {
    return filtered;
  }
  return topScore >= 0.4 ? normalized.slice(0, 2) : [];
}
