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

  return createPortal(
    <div
      ref={scrollRef}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 200,
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        background: "#131316",
        overflowY: "auto",
        WebkitOverflowScrolling: "touch",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between"
        style={{
          padding: "16px 20px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          flexShrink: 0,
        }}
      >
        <button
          onClick={onClose}
          className="font-gothic text-[13px] border-none cursor-pointer"
          style={{ color: "rgba(255,255,255,0.4)", background: "none", padding: "4px 0" }}
        >
          キャンセル
        </button>
        <div className="font-gothic text-[14px] font-bold text-white/80">
          作品追加リクエスト
        </div>
        <button
          onClick={handleSubmit}
          disabled={!canSubmit || status === "sending"}
          className="font-gothic text-[13px] font-bold border-none cursor-pointer"
          style={{
            background: "none",
            padding: "4px 0",
            color: !canSubmit || status === "sending"
              ? "rgba(255,255,255,0.15)"
              : "#00B894",
          }}
        >
          {status === "sending" ? "送信中…" : "送信"}
        </button>
      </div>

      {status === "sent" ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center" style={{ padding: 40 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📚</div>
          <div className="font-gothic text-[15px] font-bold text-white/80" style={{ marginBottom: 6 }}>
            リクエストを送信しました
          </div>
          <div className="font-gothic text-[12px] text-white/30" style={{ marginBottom: 20 }}>
            ありがとうございます。追加を検討いたします。
          </div>
          <button
            onClick={onClose}
            className="font-gothic text-[13px] font-semibold border-none cursor-pointer rounded-xl"
            style={{
              padding: "12px 32px",
              background: "rgba(255,255,255,0.06)",
              color: "rgba(255,255,255,0.5)",
            }}
          >
            閉じる
          </button>
        </div>
      ) : (
        <div style={{ padding: "16px 20px", flex: 1 }}>
          {/* Note about copyright */}
          <div
            className="font-gothic text-[11px] rounded-lg"
            style={{
              padding: "10px 14px",
              marginBottom: 20,
              background: "rgba(0,184,148,0.06)",
              color: "rgba(0,184,148,0.6)",
              border: "1px solid rgba(0,184,148,0.12)",
              lineHeight: 1.7,
            }}
          >
            著作権の保護期間が満了した作品のみ追加が可能です。原則として著者の没後70年が経過した作品が対象となります。
          </div>

          {/* Author name */}
          <label className="font-gothic text-[12px] text-white/40" style={{ display: "block", marginBottom: 6 }}>
            作家名
          </label>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="例：宮沢賢治"
            maxLength={100}
            className="w-full rounded-xl font-gothic text-[14px] text-white/70 placeholder:text-white/15 border-none outline-none"
            style={{
              padding: "12px 16px",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.06)",
              marginBottom: 16,
            }}
          />

          {/* Work title */}
          <label className="font-gothic text-[12px] text-white/40" style={{ display: "block", marginBottom: 6 }}>
            作品名
          </label>
          <input
            type="text"
            value={workTitle}
            onChange={(e) => setWorkTitle(e.target.value)}
            placeholder="例：銀河鉄道の夜"
            maxLength={200}
            className="w-full rounded-xl font-gothic text-[14px] text-white/70 placeholder:text-white/15 border-none outline-none"
            style={{
              padding: "12px 16px",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.06)",
              marginBottom: 16,
            }}
          />

          {/* Note */}
          <label className="font-gothic text-[12px] text-white/40" style={{ display: "block", marginBottom: 6 }}>
            備考（任意）
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="追加してほしい理由やその他ご要望があれば"
            maxLength={500}
            className="w-full rounded-xl font-gothic text-[13px] text-white/70 placeholder:text-white/15 border-none outline-none resize-none"
            style={{
              padding: "14px 16px",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.06)",
              minHeight: 80,
              lineHeight: 1.7,
            }}
          />

          {/* Error message */}
          {status === "error" && (
            <div
              className="font-gothic text-[12px] rounded-lg text-center"
              style={{
                padding: "10px 14px",
                marginTop: 14,
                background: "rgba(255,107,107,0.08)",
                color: "#FF6B6B",
                border: "1px solid rgba(255,107,107,0.15)",
              }}
            >
              {errorMsg}
            </div>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
