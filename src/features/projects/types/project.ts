export interface Project {
  id: string;
  pageId?: string;
  lastEditedTime?: string;
  title: string;
  description: string;
  tags: string[];
  thumbnailUrl?: string;
  githubUrl?: string;
  demoUrl?: string;
  award?: string;
  figmaUrl?: string;
  overview: {
    goal: string;
    background: string;
    role: string;
    period: string;
    members: string;
  };
  blocks?: unknown[];
}
