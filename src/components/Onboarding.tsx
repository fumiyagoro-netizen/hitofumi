"use client";

import { useState, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";

const STEPS = [
  {
    title: "ひとふみへようこそ",
    body: "名作文学の心に刺さる一文（ひとふみ）から\n始まる、新しい読書体験。",
  },
  {
    title: "一文から出会う",
    body: "名作のなかから選ばれた\n珠玉の一文をスワイプで探索。\n気になる一文から作品の世界へ。",
  },
  {
    title: "読みやすく、整えました",
    body: "古い言葉づかいや漢字は\n現代の文章にそっと変換。\n文学の美しさはそのままに、\nすらすら読める「readable」でお届け。",
  },
  {
    title: "すべて無料で読める",
    body: "太宰治・夏目漱石・芥川龍之介など\n100作品以上の名作を全文無料で。\nアカウント登録も不要です。",
  },
];

interface Props {
  onComplete: () => void;
}

/** 「ひとふみとは」: 4枚の説明。画面いっぱいに出す */
export default function Onboarding({ onComplete }: Props) {
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;

  const handleNext = useCallback(() => {
    if (!last) setStep(step + 1);
    else onComplete();
  }, [step, last, onComplete]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onComplete]);

  const current = STEPS[step];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ひとふみとは"
      className="animate-fade-in fixed inset-0 z-[200] flex flex-col bg-ground text-ink"
      style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="wrap flex h-14 items-center justify-between lg:h-[72px]">
        <p className="text-[13px] text-mute">
          <span className="num text-ink">{step + 1}</span>
          <span className="num"> / {STEPS.length}</span>
        </p>
        <button type="button" onClick={onComplete} className="btn btn-sm btn-quiet -mr-1 !min-h-[36px]">
          {last ? "閉じる" : "スキップ"}
        </button>
      </div>

      <div className="wrap flex flex-1 flex-col justify-center">
        <div key={step} className="animate-fade-in max-w-[30em]">
          <h2 className="sentence text-[32px] font-extrabold leading-[1.45] md:text-[44px] lg:text-[52px]">{current.title}</h2>
          <p className="mt-6 whitespace-pre-line text-[16px] leading-[2] text-mute lg:text-[17px]">{current.body}</p>
        </div>
      </div>

      <div className="wrap pb-8 lg:pb-14">
        <div className="flex gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-[3px] flex-1 rounded-full transition-colors duration-300 ${i <= step ? "bg-ink" : "bg-line"}`}
            />
          ))}
        </div>
        <div className="mt-6 flex gap-3">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className="btn btn-line flex-1 lg:flex-none">
              もどる
            </button>
          )}
          <button type="button" onClick={handleNext} className="btn btn-solid flex-1 lg:min-w-[220px] lg:flex-none">
            {last ? "はじめる" : "次へ"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
