"use client";

import type { Punchline, Work } from "@/types/content";
import BackButton from "@/components/BackButton";
import Link from "next/link";

interface Props {
  punchline: Punchline;
  work: Work;
}

export default function ExplanationView({ punchline: pl, work }: Props) {
  return (
    <div className="min-h-dvh animate-fade-up" style={{ paddingBottom: 48 }}>
      <div style={{ padding: "16px 24px" }}>
        <BackButton href={`/punchline/${pl.id}`} />
      </div>

      {/* Punchline quote card */}
      <div
        className="rounded-[14px] animate-fade-up"
        style={{
          margin: "8px 24px 28px",
          padding: "20px 24px",
          animationDelay: "0.05s",
          background: `linear-gradient(135deg, ${pl.gradient[0]}18, ${pl.gradient[1]}18)`,
          border: `1px solid ${pl.gradient[0]}30`,
        }}
      >
        <div className="font-mincho text-[17px] font-semibold leading-[1.7] text-white whitespace-pre-line" style={{ marginBottom: 8 }}>
          {pl.text}
        </div>
        <div className="text-[11px] text-white/35 font-gothic">
          {work.author}「{work.title}」
        </div>
      </div>

      {/* Explanation label */}
      <div className="animate-fade-up" style={{ padding: "0 28px", marginBottom: 10, animationDelay: "0.1s" }}>
        <div
          className="text-[11px] font-gothic font-semibold tracking-[0.12em]"
          style={{ color: "var(--color-accent)" }}
        >
          背景解説
        </div>
      </div>

      {/* Explanation text */}
      <div className="animate-fade-up" style={{ padding: "0 28px", marginBottom: 36, animationDelay: "0.15s" }}>
        <div className="font-gothic text-[15px] leading-[2.1] text-white/80">
          {pl.explanation}
        </div>
      </div>

      {/* Hook */}
      <div
        className="rounded-[14px] animate-fade-up"
        style={{
          margin: "0 28px 36px",
          padding: "20px 24px",
          animationDelay: "0.2s",
          background: "rgba(108,92,231,0.06)",
          borderLeft: "3px solid #6C5CE7",
        }}
      >
        <div className="font-mincho text-base font-semibold leading-[1.7]" style={{ color: "var(--color-accent)" }}>
          {pl.hook}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col animate-fade-up" style={{ padding: "0 28px", gap: 12, animationDelay: "0.25s" }}>
        <Link
          href={`/work/${work.work_id}?from=${pl.id}`}
          className="block text-center rounded-[14px] text-[15px] font-gothic font-bold text-white cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
          style={{
            padding: "16px 20px",
            background: "linear-gradient(135deg, #6C5CE7, #A29BFE)",
            boxShadow: "0 6px 24px rgba(108,92,231,0.3)",
          }}
        >
          この作品を読んでみる →
        </Link>
        <Link
          href="/"
          className="block text-center rounded-[14px] text-[13px] font-gothic text-white/35 cursor-pointer"
          style={{
            padding: "14px 20px",
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          他のパンチラインを見る
        </Link>
      </div>
    </div>
  );
}
