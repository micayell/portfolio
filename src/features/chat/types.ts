export interface SuggestedAction {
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

export interface ChatMessageItem {
  role: "user" | "assistant";
  content: string;
  timestamp?: Date;
  suggestedAction?: SuggestedAction;
  sources?: ChatSource[];
}
