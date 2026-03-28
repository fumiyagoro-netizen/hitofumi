"use client";

import type { Work, Punchline } from "@/types/content";
import BackButton from "@/components/BackButton";
import PunchlineCard from "@/components/PunchlineCard";
import Tag from "@/components/Tag";
import Link from "next/link";

interface Props {
  work: Work;
}

export default function WorkSummaryView({ work }: Props) {
  return (
    <div className="min-h-dvh animate-fade-up" style={{ paddingBottom: 48 }}>
      <div className="flex items-center justify-between" style={{ padding: "16px 24px" }}>
        <BackButton href="/" />
        <Link
          href="/"
          className="flex items-center gap-1 no-underline"
          style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, fontFamily: "var(--font-gothic), sans-serif" }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </Link>
      </div>

      {/* Hero card */}
      <div
        className="rounded-[18px] overflow-hidden animate-fade-up"
        style={{ margin: "8px 24px 28px", animationDelay: "0.05s" }}
      >
        <div
          className="relative"
          style={{
            padding: "44px 28px 32px",
            background: `linear-gradient(160deg, ${work.gradient[0]}, ${work.gradient[1]})`,
          }}
        >
          <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.5), rgba(0,0,0,0.05))" }} />
          <div className="relative z-[1]">
            <div className="font-mincho text-[28px] font-extrabold text-white" style={{ marginBottom: 8 }}>
              {work.title}
            </div>
            <div className="font-gothic text-[13px] text-white/65" style={{ marginBottom: 16 }}>
              {work.author}（{work.year}年）
            </div>
            <div className="flex flex-wrap" style={{ gap: 8 }}>
              <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.8)">約{work.reading_time_min}分</Tag>
              <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.8)">{work.char_count.toLocaleString()}字</Tag>
            </div>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="animate-fade-up" style={{ padding: "0 28px", marginBottom: 10, animationDelay: "0.1s" }}>
        <div className="text-[11px] font-gothic font-semibold tracking-[0.12em]" style={{ color: "var(--color-accent-green)" }}>
          あらすじ — {work.one_line}
        </div>
      </div>
      <div className="animate-fade-up" style={{ padding: "0 28px", marginBottom: 32, animationDelay: "0.15s" }}>
        <div className="font-gothic text-[15px] leading-[2.1] text-white/80">
          {work.summary}
        </div>
      </div>

      {/* Punchlines from this work */}
      <div className="animate-fade-up" style={{ marginBottom: 32, animationDelay: "0.2s" }}>
        <div className="font-gothic text-[13px] font-semibold text-white/40" style={{ padding: "0 28px", marginBottom: 14 }}>
          この作品のパンチライン
        </div>
        <div className="flex overflow-x-auto hide-scrollbar" style={{ padding: "0 24px", gap: 12 }}>
          {work.punchlines.map((pl) => (
            <PunchlineCard key={pl.id} punchline={pl} work={work} />
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="animate-fade-up" style={{ padding: "0 28px", animationDelay: "0.25s" }}>
        <Link
          href={`/work/${work.work_id}/read`}
          className="block w-full text-center rounded-[14px] text-[15px] font-gothic font-bold cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98] no-underline"
          style={{
            padding: "16px 20px",
            background: "linear-gradient(135deg, #00B894, #55EFC4)",
            color: "#1a1a1f",
            boxShadow: "0 6px 24px rgba(0,184,148,0.25)",
          }}
        >
          本文を読む →
        </Link>
      </div>
    </div>
  );
}
