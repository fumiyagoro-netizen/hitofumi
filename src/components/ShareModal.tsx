"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import type { Punchline, WorkMeta } from "@/types/content";

/** シェアに使うのは一文の本文と作品名・作者名だけ */
type SharePunchline = Pick<Punchline, "id" | "text">;
type ShareWork = Pick<WorkMeta, "title" | "author">;
import ShareCard, { shareAsImage } from "./ShareCard";
import Icon from "@/components/Icon";

interface ShareModalProps {
  punchline: SharePunchline;
  work: ShareWork;
  onClose: () => void;
}

export default function ShareModal({ punchline, work, onClose }: ShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  }, []);

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement) => {
    canvasRef.current = canvas;
  }, []);

  const handleShareText = useCallback(async () => {
    const url = typeof window !== "undefined"
      ? `${window.location.origin}/punchline/${punchline.id}`
      : "";
    const text = `「${punchline.text}」── ${work.author}『${work.title}』\n\n#ひとふみ #文学`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ text, url });
        return;
      } catch {
        // User cancelled or not supported, fall through to clipboard
      }
    }

    // Fallback: copy to clipboard
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast("コピーしました");
    } catch {
      showToast("コピーできませんでした");
    }
  }, [punchline, work, showToast]);

  const handleSaveImage = useCallback(async () => {
    if (!canvasRef.current) return;
    setSaving(true);
    const result = await shareAsImage(canvasRef.current, punchline, work);
    setSaving(false);
    if (result === "downloaded") {
      showToast("\u753B\u50CF\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F");
    } else if (result === "shared") {
      showToast("\u30B7\u30A7\u30A2\u3057\u307E\u3057\u305F");
    }
  }, [punchline, work, showToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // 一文ページの縦スクロールの中に置くと重なりがずれるので、body の直下に出す
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="シェア"
      className="animate-fade-in fixed inset-0 z-[300] flex items-end justify-center bg-black/50 lg:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-sheet-up relative w-full max-w-[440px] rounded-t-[28px] bg-ground px-5 pt-3 text-ink lg:rounded-[28px] lg:pb-6"
        style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-line lg:hidden" aria-hidden />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-bold">シェア</h2>
          <button type="button" onClick={onClose} className="icon-btn -mr-2" aria-label="閉じる">
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl shadow-[0_0_0_1px_var(--line)]">
          <ShareCard punchline={punchline} work={work} onReady={handleCanvasReady} />
        </div>

        <div className="mt-5 flex gap-3">
          <button type="button" onClick={handleShareText} className="btn btn-line flex-1 px-4">
            テキストをシェア
          </button>
          <button
            type="button"
            onClick={handleSaveImage}
            disabled={saving}
            className="btn btn-solid flex-1 px-4 disabled:cursor-wait disabled:opacity-60"
          >
            {saving ? "保存中…" : "画像を保存"}
          </button>
        </div>

        {toast && (
          <div
            role="status"
            className="animate-fade-in pointer-events-none absolute inset-x-0 bottom-[100px] flex justify-center"
          >
            <span className="rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-on-ink">{toast}</span>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
