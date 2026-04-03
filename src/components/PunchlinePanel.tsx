"use client";

import type { Punchline } from "@/types/content";

interface Props {
  punchlines: Punchline[];
  workTitle: string;
  gradient: [string, string];
  onClose: () => void;
  onJumpTo?: (punchlineId: string, sectionIndex: number) => void;
}

const positionLabel: Record<string, string> = {
  冒頭: "冒頭",
  序盤: "序盤",
  中盤: "中盤",
  後半: "後半",
  終盤: "終盤",
  ラスト: "ラスト",
  ラスト直前: "終盤",
  ラスト手前: "終盤",
};

export default function PunchlinePanel({ punchlines, workTitle, gradient, onClose, onJumpTo }: Props) {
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
          maxHeight: "80dvh",
          background: "#1a1a1f",
          borderRadius: "20px 20px 0 0",
          padding: "24px 20px 40px",
          animation: "slideUp 0.3s ease",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Handle bar */}
        <div
          style={{
            width: 36,
            height: 4,
            borderRadius: 2,
            background: "rgba(255,255,255,0.2)",
            margin: "0 auto 16px",
            flexShrink: 0,
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between" style={{ marginBottom: 16, flexShrink: 0 }}>
          <div>
            <div className="font-gothic text-[15px] font-bold text-white/80 flex items-center" style={{ gap: 6 }}>
              <span style={{ color: gradient[0] }}>✦</span>
              ひとふみ
            </div>
            <div className="font-gothic text-[11px] text-white/25" style={{ marginTop: 2 }}>
              『{workTitle}』— {punchlines.length}件
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex items-center justify-center rounded-lg border-none cursor-pointer"
            style={{ width: 36, height: 36, background: "rgba(255,255,255,0.05)" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Punchline list */}
        <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
          <div className="flex flex-col" style={{ gap: 10 }}>
            {punchlines.map((pl, i) => (
              <div
                key={pl.id}
                className="rounded-xl"
                style={{
                  padding: "14px 16px",
                  background: `linear-gradient(135deg, ${gradient[0]}08, ${gradient[1]}04)`,
                  border: `1px solid ${gradient[0]}15`,
                  cursor: onJumpTo ? "pointer" : undefined,
                }}
                onClick={() => {
                  // Find section index from the work data — passed via onJumpTo
                  onJumpTo?.(pl.id, i);
                }}
              >
                <div
                  className="font-mincho text-[13px] text-white/60 leading-[1.8]"
                  style={{
                    borderLeft: `2px solid ${gradient[0]}60`,
                    paddingLeft: 10,
                  }}
                >
                  {pl.text.length > 80 ? pl.text.slice(0, 80) + "…" : pl.text}
                  {onJumpTo && (
                    <span className="font-gothic text-[10px] text-white/20" style={{ marginLeft: 6 }}>
                      → 該当箇所へ
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between" style={{ marginTop: 8 }}>
                  <span
                    className="font-gothic text-[10px] rounded-md"
                    style={{
                      padding: "2px 8px",
                      color: gradient[0],
                      background: `${gradient[0]}12`,
                    }}
                  >
                    {positionLabel[pl.position] || pl.position}
                  </span>
                  <span className="font-gothic text-[10px] text-white/15">
                    {i + 1} / {punchlines.length}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
