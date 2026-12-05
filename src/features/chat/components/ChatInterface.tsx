"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { FaPaperPlane } from "react-icons/fa";
import ChatMessage from "@/features/chat/components/ChatMessage";
import { ChatMessageItem, SuggestedAction } from "@/features/chat/types";

interface ChatInterfaceProps {
  initialMessages?: ChatMessageItem[];
  onActionClick?: (action: SuggestedAction) => void;
}

async function requestAssistantReply(
  messageText: string,
  historySnapshot: ChatMessageItem[]
): Promise<ChatMessageItem> {
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: messageText,
        conversationHistory: historySnapshot.slice(-5).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error("Failed to get response:", response.status);
      return {
        role: "assistant",
        content:
          data?.text || "오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
        timestamp: new Date(),
      };
    }

    return {
      role: "assistant",
      content: data?.text || "죄송합니다. 응답을 가져오는 데 실패했습니다.",
      timestamp: new Date(),
      suggestedAction: data?.suggestedAction || undefined,
      sources: Array.isArray(data?.sources) ? data.sources : undefined,
    };
  } catch (error) {
    console.error("Chat error:", error);
    return {
      role: "assistant",
      content: "오류가 발생했습니다. 다시 시도해 주세요.",
      timestamp: new Date(),
    };
  }
}

export default function ChatInterface({
  initialMessages,
  onActionClick,
}: ChatInterfaceProps) {
  const initialUserMessage = initialMessages
    ? [...initialMessages].reverse().find((msg) => msg.role === "user")
    : undefined;

  const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages || []);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(Boolean(initialUserMessage));
  const hasProcessedInitial = useRef(false);

  // 초기 메시지가 있으면 비동기로 답변 요청 (effect 내 동기 setState 회피)
  useEffect(() => {
    if (!initialUserMessage || hasProcessedInitial.current) return;
    hasProcessedInitial.current = true;

    let cancelled = false;
    void requestAssistantReply(initialUserMessage.content, []).then(
      (assistantMessage) => {
        if (cancelled) return;
        setMessages((prev) => [...prev, assistantMessage]);
        setIsLoading(false);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [initialUserMessage]);

  const handleSend = useCallback(
    async (messageText: string) => {
      if (!messageText.trim() || isLoading) return;

      const historyBeforeSend = messages;
      const userMessage: ChatMessageItem = {
        role: "user",
        content: messageText,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setIsLoading(true);

      const assistantMessage = await requestAssistantReply(
        messageText,
        historyBeforeSend
      );
      setMessages((prev) => [...prev, assistantMessage]);
      setIsLoading(false);
    },
    [isLoading, messages]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSend(input);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Chat Messages */}
      <div className="mb-6 max-h-[400px] overflow-y-auto space-y-4 px-2">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-400 dark:text-gray-500 text-sm">
              제 포트폴리오에 대해 궁금한 점이 있으신가요?
            </p>
          </div>
        ) : (
          messages.map((message, index) => (
            <ChatMessage
              key={index}
              {...message}
              onActionClick={onActionClick}
            />
          ))
        )}
        {isLoading && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center">
              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
            </div>
            <div className="bg-gray-100 dark:bg-zinc-800 rounded-2xl px-4 py-3">
              <p className="text-sm text-gray-400">포트폴리오 검색 및 답변 생성 중...</p>
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="relative">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="무엇이든 물어보세요..."
          className="w-full px-6 py-4 pr-14 bg-gray-100 dark:bg-zinc-800 rounded-full text-black dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300 dark:focus:ring-zinc-600 transition-all"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-black dark:bg-white text-white dark:text-black rounded-full flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed hover:scale-105 transition-transform cursor-pointer"
        >
          <FaPaperPlane size={18} />
        </button>
      </form>
    </div>
  );
}
