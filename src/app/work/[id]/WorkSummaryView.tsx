"use client";

import type { WorkMeta, Punchline } from "@/types/content";
import BackButton from "@/components/BackButton";
import Breadcrumbs from "@/components/Breadcrumbs";
import PunchlineCard from "@/components/PunchlineCard";
import BookCover from "@/components/BookCover";
import Tag from "@/components/Tag";
import GenreTag from "@/components/GenreTag";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";
import { useToast } from "@/components/Toast";

interface Props {
  work: WorkMeta;
}

export default function WorkSummaryView({ work }: Props) {
  const { getWorkProgress, isInBookshelf, toggleBookshelf } = useUserData();
  const toast = useToast();
  const inShelf = isInBookshelf(work.work_id);
  const progress = getWorkProgress(work.work_id);
  const progressRatio = progress
    ? progress.direction === "vertical" && progress.totalPages > 1
      ? progress.page / (progress.totalPages - 1)
      : progress.scrollRatio ?? 0
    : 0;
  const hasProgress = progressRatio > 0;
  return (
    <div className="min-h-dvh animate-fade-up" style={{ paddingBottom: 48 }}>
      <div style={{ padding: "12px 24px 0" }}>
        <Breadcrumbs items={[{ label: "ホーム", href: "/" }, { label: "作品一覧", href: "/works" }, { label: work.title }]} />
      </div>
      <div className="flex items-center justify-between" style={{ padding: "8px 24px" }}>
        <BackButton href="/" />
        <div className="flex items-center" style={{ gap: 8 }}>
          <button
            onClick={() => {
              toggleBookshelf(work.work_id);
              toast.show(inShelf ? "本棚から削除しました" : "本棚に追加しました");
            }}
            className="flex items-center justify-center border-none cursor-pointer rounded-xl transition-all duration-200"
            style={{
              width: 36,
              height: 36,
              background: inShelf ? "rgba(162,155,254,0.15)" : "rgba(255,255,255,0.06)",
            }}
            aria-label={inShelf ? "本棚から削除" : "本棚に追加"}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill={inShelf ? "var(--color-accent)" : "none"} stroke={inShelf ? "var(--color-accent)" : "rgba(255,255,255,0.35)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </button>
          <Link
            href="/"
            className="flex items-center justify-center rounded-xl no-underline"
            style={{ width: 36, height: 36, background: "rgba(255,255,255,0.06)" }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Hero card */}
      <div
        className="animate-fade-up"
        style={{ margin: "8px 24px 28px", animationDelay: "0.05s" }}
      >
        <BookCover
          gradient={work.gradient as [string, string]}
          size="lg"
          style={{ width: "100%", minHeight: 200 }}
        >
          <div style={{ padding: "44px 28px 32px" }}>
            <div className="font-mincho text-[28px] font-extrabold text-white" style={{ marginBottom: 8 }}>
              {work.title}
            </div>
            <Link
              href={`/author/${encodeURIComponent(work.author)}`}
              className="font-gothic text-[13px] no-underline hover:underline"
              style={{ color: "rgba(255,255,255,0.65)", marginBottom: 16, display: "inline-block" }}
            >
              {work.author}（{work.year}年）
            </Link>
            <div className="flex flex-wrap" style={{ gap: 8 }}>
              <GenreTag genre={work.genre} />
              <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.8)">約{work.reading_time_min}分</Tag>
              <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.8)">{work.char_count.toLocaleString()}字</Tag>
              {work.tags?.map((t) => (
                <Tag key={t} bg="rgba(255,255,255,0.08)" color="rgba(255,255,255,0.5)">{t}</Tag>
              ))}
            </div>
          </div>
        </BookCover>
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
          この作品のひとふみ
        </div>
        <div className="flex overflow-x-auto hide-scrollbar" style={{ padding: "0 24px", gap: 12 }}>
          {work.punchlines.map((pl) => (
            <PunchlineCard key={pl.id} punchline={pl} work={work} />
          ))}
        </div>
      </div>

      {/* Reading progress */}
      {hasProgress && (
        <div className="animate-fade-up" style={{ padding: "0 28px", marginBottom: 16, animationDelay: "0.25s" }}>
          <div className="flex items-center" style={{ gap: 10 }}>
            <div className="font-gothic text-[11px] text-white/30 shrink-0">
              読書進捗
            </div>
            <div className="flex-1 rounded-full overflow-hidden" style={{ height: 4, background: "rgba(255,255,255,0.06)" }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.round(progressRatio * 100))}%`,
                  background: "linear-gradient(90deg, #00B894, #55EFC4)",
                  transition: "width 0.3s ease",
                }}
              />
            </div>
            <div className="font-gothic text-[11px] text-white/30 shrink-0">
              {Math.round(progressRatio * 100)}%
            </div>
          </div>
        </div>
      )}

      {/* CTA */}
      <div className="animate-fade-up" style={{ padding: "0 28px", animationDelay: "0.3s" }}>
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
          {hasProgress ? "続きを読む →" : "本文を読む →"}
        </Link>
      </div>
    </div>
  );
}
