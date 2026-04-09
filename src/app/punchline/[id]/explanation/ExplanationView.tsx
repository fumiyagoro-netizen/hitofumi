"use client";

import type { Punchline, WorkMeta } from "@/types/content";
import BackButton from "@/components/BackButton";
import Breadcrumbs from "@/components/Breadcrumbs";
import PunchlineCard from "@/components/PunchlineCard";
import Link from "next/link";

interface Props {
  punchline: Punchline;
  work: WorkMeta;
  siblings: (Punchline & { work: WorkMeta })[];
  relatedByEmotion: (Punchline & { work: WorkMeta })[];
}

export default function ExplanationView({ punchline: pl, work, siblings, relatedByEmotion }: Props) {
  return (
    <div className="min-h-dvh animate-fade-up" style={{ paddingBottom: 48 }}>
      <div style={{ padding: "12px 24px 0" }}>
        <Breadcrumbs items={[
          { label: "ホーム", href: "/" },
          { label: work.title, href: `/work/${work.work_id}` },
          { label: pl.text.slice(0, 12) + "...", href: `/punchline/${pl.id}` },
          { label: "背景解説" },
        ]} />
      </div>
      <div style={{ padding: "8px 24px" }}>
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
        <div className="font-murecho text-[17px] font-semibold leading-[1.7] text-white whitespace-pre-line" style={{ marginBottom: 8 }}>
          {pl.text}
        </div>
        <div className="text-[11px] text-white/35 font-gothic">
          {work.author}「{work.title}」
        </div>
      </div>

      {/* Explanation label */}
      <div className="animate-fade-up" style={{ padding: "0 28px", marginBottom: 10, animationDelay: "0.1s" }}>
        <div className="text-[11px] font-gothic font-semibold tracking-[0.12em]" style={{ color: "var(--color-accent)" }}>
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
          href={`/work/${work.work_id}`}
          className="block text-center rounded-[14px] text-[15px] font-gothic font-bold text-white cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98] no-underline"
          style={{
            padding: "16px 20px",
            background: "linear-gradient(135deg, #6C5CE7, #A29BFE)",
            boxShadow: "0 6px 24px rgba(108,92,231,0.3)",
          }}
        >
          あらすじを見てみる →
        </Link>
        <Link
          href={`/work/${work.work_id}/read`}
          className="block text-center rounded-[14px] text-[13px] font-gothic cursor-pointer no-underline"
          style={{
            padding: "14px 20px",
            color: "var(--color-accent-green)",
            background: "rgba(0,206,201,0.06)",
            border: "1px solid rgba(0,206,201,0.15)",
          }}
        >
          本文を読む →
        </Link>
      </div>

      {/* Sibling punchlines from same work */}
      {siblings.length > 0 && (
        <div className="animate-fade-up" style={{ marginTop: 48, animationDelay: "0.3s" }}>
          <div className="font-gothic text-[13px] font-semibold text-white/40" style={{ padding: "0 28px", marginBottom: 16 }}>
            『{work.title}』の他のひとふみ
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ padding: "0 24px", gap: 12 }}
          >
            {siblings.map((sib) => (
              <PunchlineCard key={sib.id} punchline={sib} work={sib.work} />
            ))}
          </div>
        </div>
      )}

      {/* Related punchlines by emotion from other works */}
      {relatedByEmotion.length > 0 && (
        <div className="animate-fade-up" style={{ marginTop: siblings.length > 0 ? 28 : 48, animationDelay: "0.35s" }}>
          <div className="font-gothic text-[13px] font-semibold text-white/40" style={{ padding: "0 28px", marginBottom: 16 }}>
            「{pl.emotion}」が響くひとふみ
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ padding: "0 24px", gap: 12 }}
          >
            {relatedByEmotion.map((rel) => (
              <PunchlineCard key={rel.id} punchline={rel} work={rel.work} />
            ))}
          </div>
        </div>
      )}

      {/* Home link */}
      <div className="text-center" style={{ marginTop: 36, padding: "0 28px" }}>
        <Link
          href="/"
          className="text-[12px] font-gothic no-underline"
          style={{ color: "rgba(255,255,255,0.25)" }}
        >
          ← ホームに戻る
        </Link>
      </div>
    </div>
  );
}
