"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import About from "@/features/about/components/About";
import Intro from "@/features/home/components/Intro";
import ChatModal from "@/features/chat/components/ChatModal";
import { ChatMessageItem, SuggestedAction } from "@/features/chat/types";
import { INTRO_SEEN_STORAGE_KEY } from "@/features/common/components/AppLayout";

const INTRO_CHANGE_EVENT = "portfolio-intro-change";

function subscribeIntroState(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(INTRO_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(INTRO_CHANGE_EVENT, callback);
  };
}

function getIntroClientSnapshot(): "show" | "hide" {
  return sessionStorage.getItem(INTRO_SEEN_STORAGE_KEY) === "true"
    ? "hide"
    : "show";
}

function getIntroServerSnapshot(): "pending" {
  return "pending";
}

interface HomeClientProps {
  profileImageUrl?: string;
}

export default function HomeClient({ profileImageUrl }: HomeClientProps) {
  const router = useRouter();
  const introState = useSyncExternalStore(
    subscribeIntroState,
    getIntroClientSnapshot,
    getIntroServerSnapshot
  );
  const [showChatModal, setShowChatModal] = useState(false);
  const [initialChatMessages, setInitialChatMessages] = useState<ChatMessageItem[]>([]);

  const handleIntroClick = () => {
    sessionStorage.setItem(INTRO_SEEN_STORAGE_KEY, "true");
    window.dispatchEvent(new Event(INTRO_CHANGE_EVENT));
  };

  const handleChatMessage = (message: string) => {
    const userMessage: ChatMessageItem = {
      role: "user",
      content: message,
      timestamp: new Date(),
    };
    setInitialChatMessages([userMessage]);
    setShowChatModal(true);
  };

  const handleCloseChatModal = () => {
    setShowChatModal(false);
    setInitialChatMessages([]);
  };

  const handleActionClick = (action: SuggestedAction) => {
    if (action.type === "navigate" && action.target) {
      setShowChatModal(false);
      router.push(action.target);
    }
  };

  return (
    <>
      {introState === "pending" && (
        <div
          className="fixed inset-0 z-[9999] bg-white dark:bg-black"
          aria-hidden="true"
        />
      )}

      {introState === "show" && (
        <div className="fixed inset-0 z-[9999] bg-white dark:bg-black transition-transform duration-700 ease-in-out">
          <Intro onEnter={handleIntroClick} />
        </div>
      )}

      <div
        className={`max-w-5xl mx-auto px-6 transition-opacity duration-700 ${
          introState === "hide" ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <About
            onSendMessage={handleChatMessage}
            profileImageUrl={profileImageUrl}
          />
        </div>
      </div>

      <ChatModal
        showChatModal={showChatModal}
        initialChatMessages={initialChatMessages}
        onClose={handleCloseChatModal}
        onActionClick={handleActionClick}
      />
    </>
  );
}
