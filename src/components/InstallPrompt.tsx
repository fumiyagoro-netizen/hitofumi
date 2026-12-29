"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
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
 *   move       — iPhone のホーム画面から開いていて、まだ記録が少ない（Safari の記録を移せることを知らせる）
 *
 * 各トリガーで1回だけ表示。✕で閉じるとそのトリガーは再表示しないが、
 * 別トリガーの条件を満たせば再度表示される。
 */

type Trigger = "history10" | "favorite" | "readWork" | "bookmark" | "move";

/** iPhone・iPad か（iPad の Safari は Mac と名のるので、指で触れるかも見る） */
export function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

function isDismissed(trigger: Trigger): boolean {
  try {
    return !!localStorage.getItem(PREFIX + trigger);
  } catch {
    return true;
  }
}

export function dismissInstallPrompt(trigger: Trigger): void {
  try {
    localStorage.setItem(PREFIX + trigger, "1");
  } catch {
    // ignore
  }
}

export default function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);
  /** 追加の案内ではなく、「Safari の記録を移せます」を出す */
  const [isMove, setIsMove] = useState(false);
  const activeTrigger = useRef<Trigger | null>(null);
  const { isLoaded, favorites, history, readWorks, bookmarks } = useUserData();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoaded) return;
    // もう追加してある。iPhone だけは Safari と記録が別なので、使いはじめに移し方を知らせる
    if (window.matchMedia("(display-mode: standalone)").matches) {
      if (!isIos() || isDismissed("move") || favorites.length + bookmarks.length > 0 || history.length >= 10) {
        setVisible(false);
        return;
      }
      activeTrigger.current = "move";
      const timer = setTimeout(() => {
        setIsMove(true);
        setVisible(true);
      }, 1200);
      return () => clearTimeout(timer);
    }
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
    // pathname: 記録を移したあと、別のページへ進んだときに見直す
  }, [isLoaded, pathname, favorites.length, history.length, readWorks.length, bookmarks.length]);

  const handleDismiss = () => {
    setVisible(false);
    if (activeTrigger.current) {
      dismissInstallPrompt(activeTrigger.current);
      activeTrigger.current = null;
    }
  };

  // 一文と作品のページでは下のボタンを、読書画面では本文を隠してしまうので出さない（ほかのページに移ったときに出る）
  if (!visible || pathname.startsWith("/punchline/") || pathname.startsWith("/work/") || pathname === "/stats/transfer") return null;

  const link = "font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink";

  return (
    <div
      role="dialog"
      aria-label={isMove ? "記録を移す案内" : "ホーム画面への追加"}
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
        {/* iPhone では、追加したアプリと Safari の記録は別（追加した直後は空）。Safari の記録は、7日使わないと消される */}
        <p className="text-[14px] font-bold">{isMove ? "Safariの記録を移せます" : "ホーム画面に追加できます"}</p>
        <p className="mt-1 text-[12px] leading-[1.7] text-mute">
          {isMove ? (
            <>
              Safariで付けた栞やお気に入りは、ここには入っていません。
              <Link href="/stats/transfer" className={link}>
                記録を移す
              </Link>
            </>
          ) : ios ? (
            <>
              Safariでは、しばらく開かないと、栞やお気に入りが消えることがあります。追加したほうは消えにくくなります。
              <span className="mt-1.5 block text-ink">
                アドレスの横のメニューから「共有」→「表示を増やす」→「ホーム画面に追加」。共有ボタンが見えていれば、そこからでも追加できます。
              </span>
              いまの記録は、追加したあとに
              <Link href="/stats/transfer" className={link}>
                移せます
              </Link>
              。
            </>
          ) : (
            "アプリのように、すぐ開けるようになります。ブラウザのメニューから「ホーム画面に追加」を選んでください。"
          )}
        </p>
      </div>
    </div>
  );
}
