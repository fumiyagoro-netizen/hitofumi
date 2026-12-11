"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

interface Props {
  onClose: () => void;
}

export default function WorkRequestModal({ onClose }: Props) {
  const [authorName, setAuthorName] = useState("");
  const [workTitle, setWorkTitle] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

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

  const canSubmit = authorName.trim() || workTitle.trim();

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setStatus("sending");
    setErrorMsg("");

    try {
      const res = await fetch("/api/work-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName: authorName.trim(),
          workTitle: workTitle.trim(),
          note: note.trim(),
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
  }, [authorName, workTitle, note, canSubmit]);

  const canSend = Boolean(canSubmit) && status !== "sending";

  return createPortal(
    <div
      ref={scrollRef}
      role="dialog"
      aria-modal="true"
      aria-label="作品追加リクエスト"
      className="animate-fade-in fixed inset-x-0 top-0 z-[200] flex h-dvh flex-col overflow-y-auto bg-ground text-ink"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <div className="shrink-0 border-b border-line" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div className="mx-auto flex h-14 w-full max-w-[640px] items-center justify-between px-5">
          <button type="button" onClick={onClose} className="btn btn-sm btn-quiet -ml-1 !min-h-[36px]">
            キャンセル
          </button>
          <h2 className="text-[15px] font-bold">作品追加リクエスト</h2>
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
          <p className="sentence text-[28px] font-extrabold leading-[1.5]">リクエストを送信しました</p>
          <p className="mt-3 text-[15px] leading-[1.9] text-mute">ありがとうございます。追加を検討いたします。</p>
          <button type="button" onClick={onClose} className="btn btn-line mt-8 self-start">
            閉じる
          </button>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[640px] flex-1 px-5 pt-6 pb-10">
          <p className="text-[13px] leading-[1.8] text-mute">
            著作権の保護期間が満了した作品のみ追加が可能です。原則として著者の没後70年が経過した作品が対象となります。
          </p>

          <label className="mt-7 block text-[13px] font-bold">
            作家名
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="例：宮沢賢治"
              maxLength={100}
              className="mt-2 w-full rounded-2xl border-none bg-surface px-4 py-3.5 text-[16px] leading-[1.7] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)] font-normal"
            />
          </label>

          <label className="mt-5 block text-[13px] font-bold">
            作品名
            <input
              type="text"
              value={workTitle}
              onChange={(e) => setWorkTitle(e.target.value)}
              placeholder="例：銀河鉄道の夜"
              maxLength={200}
              className="mt-2 w-full rounded-2xl border-none bg-surface px-4 py-3.5 text-[16px] leading-[1.7] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)] font-normal"
            />
          </label>

          <label className="mt-5 block text-[13px] font-bold">
            備考<span className="ml-1.5 font-normal text-mute">任意</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="追加してほしい理由やその他ご要望があれば"
              maxLength={500}
              className="mt-2 w-full rounded-2xl border-none bg-surface px-4 py-3.5 text-[16px] leading-[1.7] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)] min-h-[110px] resize-none font-normal"
            />
          </label>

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
