"use client";

import { useState, useEffect } from "react";
import { useUserData } from "@/contexts/UserDataContext";

const STORAGE_KEY = "hitofumi:installPromptDismissed";

/** エンゲージメント後に表示する「ホーム画面に追加」バナー */
export default function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const { favorites, history } = useUserData();

  useEffect(() => {
    // Already dismissed
    try {
      if (localStorage.getItem(STORAGE_KEY)) return;
    } catch {
      return;
    }

    // Already installed as PWA (standalone mode)
    if (window.matchMedia("(display-mode: standalone)").matches) return;

    // Show after 3+ history entries or 1+ favorites
    if (history.length >= 3 || favorites.length >= 1) {
      // Delay for smooth appearance
      const timer = setTimeout(() => setVisible(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [history.length, favorites.length]);

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  };

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-6 left-4 right-4 z-50 animate-fade-up"
      style={{ maxWidth: 400, margin: "0 auto" }}
    >
      <div
        className="relative rounded-2xl backdrop-blur-xl"
        style={{
          background: "rgba(30, 30, 36, 0.92)",
          border: "1px solid rgba(255,255,255,0.08)",
          padding: "16px 44px 16px 16px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
        }}
      >
        <button
          onClick={dismiss}
          className="absolute top-3 right-3 border-none bg-transparent cursor-pointer flex items-center justify-center"
          style={{
            width: 28,
            height: 28,
            color: "rgba(255,255,255,0.4)",
            fontSize: 18,
          }}
          aria-label="閉じる"
        >
          ✕
        </button>
        <div className="flex items-start gap-3">
          <span className="text-xl shrink-0" style={{ lineHeight: 1.4 }}>📖</span>
          <div>
            <div
              className="font-gothic text-[13px] font-bold"
              style={{ color: "rgba(255,255,255,0.9)", marginBottom: 2 }}
            >
              ホーム画面に追加すると
            </div>
            <div
              className="font-gothic text-[12px]"
              style={{ color: "rgba(255,255,255,0.55)" }}
            >
              履歴や♡が保持されます！
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
