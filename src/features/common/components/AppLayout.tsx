"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import Header from "@/features/common/components/Header";

export const INTRO_SEEN_STORAGE_KEY = "portfolio_intro_seen";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // "/" 외의 경로로 직접 유입된 방문자는 이후 "/"로 이동해도 Intro를 다시 띄우지 않도록 세션 기록
  useEffect(() => {
    if (pathname && pathname !== "/") {
      sessionStorage.setItem(INTRO_SEEN_STORAGE_KEY, "true");
    }
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-black text-black dark:text-white font-sans overflow-x-hidden">
      <Header />
      <main className="flex-1 pt-16 pb-20 w-full">{children}</main>
      <footer className="py-8 text-center text-xs tracking-widest text-gray-400 border-t border-gray-100 dark:border-zinc-900 uppercase">
        © 2026 Kim Chang Ju. All rights reserved.
      </footer>
    </div>
  );
}
