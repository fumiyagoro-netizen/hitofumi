"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

interface Props {
  onClose: () => void;
}

const CATEGORIES = [
  { id: "bug", label: "バグ報告", icon: "🐛" },
  { id: "feature", label: "機能リクエスト", icon: "💡" },
  { id: "other", label: "その他", icon: "💬" },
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
          ご意見・不具合報告
        </div>
        <button
          onClick={handleSubmit}
          disabled={!message.trim() || status === "sending"}
          className="font-gothic text-[13px] font-bold border-none cursor-pointer"
          style={{
            background: "none",
            padding: "4px 0",
            color: !message.trim() || status === "sending"
              ? "rgba(255,255,255,0.15)"
              : "#A29BFE",
          }}
        >
          {status === "sending" ? "送信中…" : "送信"}
        </button>
      </div>

      {/* ── Sent state ── */}
      {status === "sent" ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center" style={{ padding: 40 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
          <div className="font-gothic text-[15px] font-bold text-white/80" style={{ marginBottom: 6 }}>
            送信しました
          </div>
          <div className="font-gothic text-[12px] text-white/30" style={{ marginBottom: 20 }}>
            ご意見ありがとうございます。改善の参考にさせていただきます。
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
          <div className="font-gothic text-[11px] text-white/25" style={{ marginBottom: 16 }}>
            個人情報の入力は不要です
          </div>

          {/* Category selector */}
          <div className="flex" style={{ gap: 8, marginBottom: 14 }}>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className="flex-1 rounded-lg border-none cursor-pointer font-gothic text-[11px] font-semibold transition-all duration-200"
                style={{
                  padding: "10px 0",
                  background:
                    category === cat.id
                      ? cat.id === "bug"
                        ? "rgba(255,107,107,0.12)"
                        : cat.id === "feature"
                          ? "rgba(108,92,231,0.12)"
                          : "rgba(255,255,255,0.08)"
                      : "rgba(255,255,255,0.03)",
                  color:
                    category === cat.id
                      ? cat.id === "bug"
                        ? "#FF6B6B"
                        : cat.id === "feature"
                          ? "#A29BFE"
                          : "rgba(255,255,255,0.6)"
                      : "rgba(255,255,255,0.25)",
                  border:
                    category === cat.id
                      ? cat.id === "bug"
                        ? "1px solid rgba(255,107,107,0.25)"
                        : cat.id === "feature"
                          ? "1px solid rgba(108,92,231,0.25)"
                          : "1px solid rgba(255,255,255,0.1)"
                      : "1px solid rgba(255,255,255,0.04)",
                }}
              >
                {cat.icon} {cat.label}
              </button>
            ))}
          </div>

          {/* Message textarea */}
          <textarea
            autoFocus
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              category === "bug"
                ? "どのような不具合がありましたか？\n（例：横読みで読んでいたのに縦読みに戻る）"
                : category === "feature"
                  ? "どのような機能があると嬉しいですか？"
                  : "ご意見やご感想をお聞かせください"
            }
            maxLength={2000}
            className="w-full rounded-xl font-gothic text-[13px] text-white/70 placeholder:text-white/15 border-none outline-none resize-none"
            style={{
              padding: "14px 16px",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.06)",
              minHeight: 160,
              marginBottom: 6,
              lineHeight: 1.7,
            }}
          />

          {/* Character count */}
          <div
            className="font-gothic text-[10px] text-right"
            style={{
              color: message.length > 1800 ? "rgba(255,107,107,0.6)" : "rgba(255,255,255,0.12)",
            }}
          >
            {message.length} / 2000
          </div>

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
