"use client";

import { useState, useCallback } from "react";

const STEPS = [
  {
    title: "ひとふみへようこそ",
    body: "名作文学の心に刺さる一文（ひとふみ）から\n始まる、新しい読書体験。",
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgba(108,92,231,0.8)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
  },
  {
    title: "一文から出会う",
    body: "名作のなかから選ばれた\n珠玉の一文をスワイプで探索。\n気になる一文から作品の世界へ。",
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgba(253,203,110,0.8)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    title: "すべて無料で読める",
    body: "太宰治・夏目漱石・芥川龍之介など\n100作品以上の名作を全文無料で。\nアカウント登録も不要です。",
    icon: (
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgba(85,239,196,0.8)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    ),
  },
];

interface Props {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: Props) {
  const [step, setStep] = useState(0);

  const handleNext = useCallback(() => {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      onComplete();
    }
  }, [step, onComplete]);

  const current = STEPS[step];

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 200,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(160deg, #131316, #1a1a2e)",
      }}
    >
      {/* Skip button */}
      {step < STEPS.length - 1 && (
        <button
          onClick={onComplete}
          style={{
            position: "absolute",
            top: 16,
            right: 20,
            color: "rgba(255,255,255,0.3)",
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "8px 12px",
            fontSize: 12,
            fontFamily: "var(--font-gothic), sans-serif",
          }}
        >
          スキップ
        </button>
      )}

      {/* Icon */}
      <div
        style={{
          width: 96,
          height: 96,
          marginBottom: 32,
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {current.icon}
      </div>

      {/* Title */}
      <div
        style={{
          marginBottom: 16,
          lineHeight: 1.5,
          fontSize: 22,
          fontWeight: "bold",
          color: "#ffffff",
          fontFamily: "var(--font-mincho), serif",
          textAlign: "center",
        }}
      >
        {current.title}
      </div>

      {/* Body */}
      <div
        style={{
          lineHeight: 1.9,
          marginBottom: 48,
          fontSize: 14,
          color: "rgba(255,255,255,0.5)",
          fontFamily: "var(--font-gothic), sans-serif",
          textAlign: "center",
          whiteSpace: "pre-line",
          padding: "0 40px",
          maxWidth: 360,
        }}
      >
        {current.body}
      </div>

      {/* Progress dots */}
      <div style={{ display: "flex", gap: 8, marginBottom: 32 }}>
        {STEPS.map((_, i) => (
          <div
            key={i}
            style={{
              width: i === step ? 24 : 8,
              height: 8,
              borderRadius: 999,
              background: i === step ? "#6C5CE7" : "rgba(255,255,255,0.15)",
              transition: "all 0.3s ease",
            }}
          />
        ))}
      </div>

      {/* Action button */}
      <button
        onClick={handleNext}
        style={{
          padding: "16px 48px",
          background: step === STEPS.length - 1
            ? "linear-gradient(135deg, #6C5CE7, #A29BFE)"
            : "rgba(255,255,255,0.1)",
          color: step === STEPS.length - 1 ? "#fff" : "rgba(255,255,255,0.7)",
          boxShadow: step === STEPS.length - 1 ? "0 6px 24px rgba(108,92,231,0.3)" : "none",
          minWidth: 200,
          border: "none",
          borderRadius: 14,
          cursor: "pointer",
          fontSize: 15,
          fontWeight: "bold",
          fontFamily: "var(--font-gothic), sans-serif",
        }}
      >
        {step === STEPS.length - 1 ? "はじめる" : "次へ"}
      </button>
    </div>
  );
}
