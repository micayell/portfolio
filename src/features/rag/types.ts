export type RagSourceType =
  | "profile"
  | "project"
  | "projects_overview"
  | "skills"
  | "workExperience"
  | "experience"
  | "education"
  | "award"
  | "certificate";

export interface RagChunkMetadata extends Record<string, unknown> {
  sourceType: RagSourceType;
  title: string;
  section?: string;
  projectId?: string;
  routeTarget: string;
  lastEditedTime?: string;
}

export interface RagDocumentChunk {
  id: string;
  content: string;
  metadata: RagChunkMetadata;
}

export interface RagSearchResult {
  id: string;
  score: number;
  content: string;
  metadata: RagChunkMetadata;
}

export interface RagSyncSummary {
  totalChunks: number;
  upsertedChunks: number;
  deletedStaleChunks: number;
  durationMs: number;
  breakdown: Record<string, number>;
}
