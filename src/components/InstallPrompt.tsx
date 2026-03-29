"use client";

import { useState, useEffect, useRef } from "react";
import { useUserData } from "@/contexts/UserDataContext";

const PREFIX = "hitofumi:installDismissed:";

/**
 * トリガー定義:
 *   history10  — ひとふみを10件以上閲覧
 *   favorite   — 1件以上お気に入り
 *   readWork   — 作品を読んで別ページに移行（readWorks に記録がある）
 *   bookmark   — 付箋をつけた
 *
 * 各トリガーで1回だけ表示。✕で閉じるとそのトリガーは再表示しないが、
 * 別トリガーの条件を満たせば再度表示される。
 */

type Trigger = "history10" | "favorite" | "readWork" | "bookmark";

function isDismissed(trigger: Trigger): boolean {
  try {
    return !!localStorage.getItem(PREFIX + trigger);
  } catch {
    return true;
  }
}

function dismiss(trigger: Trigger): void {
  try {
    localStorage.setItem(PREFIX + trigger, "1");
  } catch {
    // ignore
  }
}

export default function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const activeTrigger = useRef<Trigger | null>(null);
  const { favorites, history, readWorks, bookmarks } = useUserData();

  useEffect(() => {
    // Already installed as PWA
    if (window.matchMedia("(display-mode: standalone)").matches) return;

    // Check triggers in priority order — show the first unmet one
    const checks: [Trigger, boolean][] = [
      ["favorite", favorites.length >= 1],
      ["bookmark", bookmarks.length >= 1],
      ["readWork", readWorks.length >= 1],
      ["history10", history.length >= 10],
    ];

    for (const [trigger, met] of checks) {
      if (met && !isDismissed(trigger)) {
        activeTrigger.current = trigger;
        const timer = setTimeout(() => setVisible(true), 2000);
        return () => clearTimeout(timer);
      }
    }

    // No trigger matched — hide if currently visible
    setVisible(false);
  }, [favorites.length, history.length, readWorks.length, bookmarks.length]);

  const handleDismiss = () => {
    setVisible(false);
    if (activeTrigger.current) {
      dismiss(activeTrigger.current);
      activeTrigger.current = null;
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
          onClick={handleDismiss}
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
              履歴やお気に入りがずっと保持されます！
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
