"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

interface Props {
  onClose: () => void;
}

const CATEGORIES = [
  { id: "bug", label: "不具合" },
  { id: "feature", label: "ほしい機能" },
  { id: "other", label: "その他" },
] as const;

type Category = (typeof CATEGORIES)[number]["id"];

export default function FeedbackModal({ onClose }: Props) {
  const [category, setCategory] = useState<Category>("bug");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // iOSキーボード対応: visualViewportの変化でスクロール位置を調整
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const handler = () => {
      if (scrollRef.current) {
        scrollRef.current.style.height = `${vv.height}px`;
      }
    };
    vv.addEventListener("resize", handler);
    handler();
    return () => vv.removeEventListener("resize", handler);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!message.trim()) return;
    setStatus("sending");
    setErrorMsg("");

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: message.trim(),
          userAgent: navigator.userAgent,
          screenSize: `${window.innerWidth}×${window.innerHeight}`,
          currentPath: window.location.pathname,
        }),
      });

      if (res.ok) {
        setStatus("sent");
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "送信に失敗しました");
        setStatus("error");
      }
    } catch {
      setErrorMsg("ネットワークエラーが発生しました");
      setStatus("error");
    }
  }, [category, message]);

  const canSend = message.trim().length > 0 && status !== "sending";

  return createPortal(
    <div
      ref={scrollRef}
      role="dialog"
      aria-modal="true"
      aria-label="ご意見・不具合報告"
      className="animate-fade-in fixed inset-x-0 top-0 z-[200] flex h-dvh flex-col overflow-y-auto bg-ground text-ink"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <div className="shrink-0 border-b border-line" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div className="mx-auto flex h-14 w-full max-w-[640px] items-center justify-between px-5">
          <button type="button" onClick={onClose} className="btn btn-sm btn-quiet -ml-1 !min-h-[36px]">
            キャンセル
          </button>
          <h2 className="text-[15px] font-bold">ご意見・不具合報告</h2>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSend}
            className="btn btn-sm btn-solid -mr-1 !min-h-[36px] disabled:cursor-default disabled:opacity-30"
          >
            {status === "sending" ? "送信中…" : "送信"}
          </button>
        </div>
      </div>

      {status === "sent" ? (
        <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-5 pb-20">
          <p className="sentence text-[28px] font-extrabold leading-[1.5]">送信しました</p>
          <p className="mt-3 text-[15px] leading-[1.9] text-mute">ご意見ありがとうございます。改善の参考にさせていただきます。</p>
          <button type="button" onClick={onClose} className="btn btn-line mt-8 self-start">
            閉じる
          </button>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[640px] flex-1 px-5 pt-6 pb-10">
          <div className="flex flex-wrap gap-2" role="group" aria-label="種類">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                aria-pressed={category === cat.id}
                className="chip"
              >
                {cat.label}
              </button>
            ))}
          </div>

          <textarea
            autoFocus
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-label="内容"
            placeholder={
              category === "bug"
                ? "どのような不具合がありましたか？\n（例：横読みで読んでいたのに縦読みに戻る）"
                : category === "feature"
                  ? "どのような機能があると嬉しいですか？"
                  : "ご意見やご感想をお聞かせください"
            }
            maxLength={2000}
            className="mt-5 min-h-[200px] w-full resize-none rounded-2xl border-none bg-surface px-4 py-3.5 text-[16px] leading-[1.8] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)]"
          />

          <div className="mt-2 flex items-start justify-between gap-4 text-[12px] text-mute">
            <p>個人情報の入力は不要です</p>
            <p className={`num shrink-0 ${message.length > 1800 ? "font-bold text-ink" : ""}`}>
              {message.length} / 2000
            </p>
          </div>

          {status === "error" && (
            <p role="alert" className="mt-5 rounded-2xl border border-ink px-4 py-3 text-[14px] font-bold">
              {errorMsg}
            </p>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
