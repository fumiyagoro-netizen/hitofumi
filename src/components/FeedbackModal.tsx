"use client";

import { useState, useCallback } from "react";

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

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        background: "rgba(0,0,0,0.6)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        animation: "fadeIn 0.2s ease",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          background: "#1a1a1f",
          borderRadius: "20px 20px 0 0",
          padding: "24px 20px calc(24px + env(safe-area-inset-bottom, 0px))",
          animation: "slideUp 0.3s ease",
        }}
      >
        {/* Handle bar */}
        <div
          style={{
            width: 36,
            height: 4,
            borderRadius: 2,
            background: "rgba(255,255,255,0.2)",
            margin: "0 auto 20px",
          }}
        />

        {/* ── Sent state ── */}
        {status === "sent" ? (
          <div className="text-center" style={{ padding: "20px 0 10px" }}>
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
          <>
            {/* Title */}
            <div className="font-gothic text-[15px] font-bold text-white/80" style={{ marginBottom: 4 }}>
              ご意見・不具合報告
            </div>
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
                minHeight: 120,
                marginBottom: 6,
                lineHeight: 1.7,
              }}
            />

            {/* Character count */}
            <div
              className="font-gothic text-[10px] text-right"
              style={{
                color: message.length > 1800 ? "rgba(255,107,107,0.6)" : "rgba(255,255,255,0.12)",
                marginBottom: 14,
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
                  marginBottom: 14,
                  background: "rgba(255,107,107,0.08)",
                  color: "#FF6B6B",
                  border: "1px solid rgba(255,107,107,0.15)",
                }}
              >
                {errorMsg}
              </div>
            )}

            {/* Actions */}
            <div className="flex" style={{ gap: 10 }}>
              <button
                onClick={onClose}
                className="font-gothic text-[13px] text-white/30 border-none cursor-pointer rounded-xl"
                style={{
                  padding: "14px 20px",
                  background: "rgba(255,255,255,0.04)",
                }}
              >
                キャンセル
              </button>
              <button
                onClick={handleSubmit}
                disabled={!message.trim() || status === "sending"}
                className="flex-1 font-gothic text-[13px] font-semibold border-none cursor-pointer rounded-xl transition-all duration-200"
                style={{
                  padding: "14px 20px",
                  background:
                    !message.trim() || status === "sending"
                      ? "rgba(255,255,255,0.04)"
                      : "linear-gradient(135deg, #6C5CE7, #A29BFE)",
                  color:
                    !message.trim() || status === "sending"
                      ? "rgba(255,255,255,0.15)"
                      : "#fff",
                  opacity: status === "sending" ? 0.6 : 1,
                }}
              >
                {status === "sending" ? "送信中…" : "送信する"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
