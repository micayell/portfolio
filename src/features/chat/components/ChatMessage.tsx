import { User, Bot, ArrowRight, FileText } from "lucide-react";
import { ChatSource, SuggestedAction } from "@/features/chat/types";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  timestamp?: Date;
  suggestedAction?: SuggestedAction;
  sources?: ChatSource[];
  onActionClick?: (action: SuggestedAction) => void;
}

export default function ChatMessage({
  role,
  content,
  timestamp,
  suggestedAction,
  sources,
  onActionClick,
}: ChatMessageProps) {
  return (
    <div className={`flex gap-3 ${role === "user" ? "justify-end" : "justify-start"}`}>
      {role === "assistant" && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center">
          <Bot size={16} className="text-gray-600 dark:text-gray-400" />
        </div>
      )}

      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
          role === "user"
            ? "bg-black dark:bg-white text-white dark:text-black"
            : "bg-gray-100 dark:bg-zinc-800 text-black dark:text-white"
        }`}
      >
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{content}</p>
        {timestamp && (
          <p className="text-xs mt-1 opacity-50">
            {timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </p>
        )}

        {role === "assistant" && sources && sources.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-gray-200/70 dark:border-zinc-700/70 flex flex-wrap gap-1.5">
            {sources.map((source) => (
              <button
                key={`${source.routeTarget}-${source.title}`}
                type="button"
                onClick={() =>
                  onActionClick?.({
                    type: "navigate",
                    target: source.routeTarget,
                    message: source.title,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-gray-200 dark:border-zinc-700 text-[11px] text-gray-600 dark:text-gray-300 hover:border-gray-400 dark:hover:border-zinc-500 transition-colors cursor-pointer"
              >
                <FileText size={11} className="shrink-0 opacity-70" />
                <span>{source.title}</span>
              </button>
            ))}
          </div>
        )}

        {suggestedAction && suggestedAction.type === "navigate" && suggestedAction.target && (
          <button
            type="button"
            onClick={() => onActionClick?.(suggestedAction)}
            className="mt-3 flex items-center gap-2 px-3 py-2 bg-black dark:bg-white text-white dark:text-black rounded-lg text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            {suggestedAction.message || "자세히 보기"}
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      {role === "user" && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center">
          <User size={16} className="text-gray-600 dark:text-gray-400" />
        </div>
      )}
    </div>
  );
}
