"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useUserData } from "@/contexts/UserDataContext";
import Icon from "@/components/Icon";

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

/** iPhone・iPad か（iPad の Safari は Mac と名のるので、指で触れるかも見る） */
function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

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
  const [ios, setIos] = useState(false);
  const activeTrigger = useRef<Trigger | null>(null);
  const { favorites, history, readWorks, bookmarks } = useUserData();
  const pathname = usePathname();

  useEffect(() => {
    // Already installed as PWA
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    // パソコンには「ホーム画面」がない
    if (!window.matchMedia("(pointer: coarse)").matches) return;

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
        const timer = setTimeout(() => {
          setIos(isIos());
          setVisible(true);
        }, 2000);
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

  // 一文のページでは下のボタンを、読書画面では本文を隠してしまうので出さない（ほかのページに移ったときに出る）
  if (!visible || pathname.startsWith("/punchline/") || pathname.endsWith("/read")) return null;

  return (
    <div
      role="dialog"
      aria-label="ホーム画面への追加"
      className="animate-sheet-up fixed inset-x-3 z-50 mx-auto max-w-[420px] bottom-[calc(70px+env(safe-area-inset-bottom,0px))] lg:bottom-6"
    >
      <div className="relative rounded-2xl border border-line bg-ground py-4 pl-5 pr-12">
        <button
          type="button"
          onClick={handleDismiss}
          className="icon-btn absolute right-1.5 top-1.5 text-mute"
          aria-label="閉じる"
        >
          <Icon name="close" size={18} />
        </button>
        <p className="text-[14px] font-bold">ホーム画面に追加できます</p>
        <p className="mt-1 text-[12px] leading-[1.7] text-mute">
          {/* iPhone では、追加したアプリと Safari の記録は別（追加した直後は空）。Safari の記録は、7日使わないと消される */}
          {ios
            ? "Safariでは、しばらく開かないと、栞やお気に入りが消えることがあります。追加したほうは消えにくくなりますが、いまの記録は移りません。使いはじめの今がおすすめです。共有ボタンから「ホーム画面に追加」を選んでください。"
            : "アプリのように、すぐ開けるようになります。ブラウザのメニューから「ホーム画面に追加」を選んでください。"}
        </p>
      </div>
    </div>
  );
}
