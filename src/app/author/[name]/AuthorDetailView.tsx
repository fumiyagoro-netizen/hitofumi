"use client";

import { useState, useMemo } from "react";
import type { WorkMeta, AuthorInfo, Genre } from "@/types/content";
import BackButton from "@/components/BackButton";
import Breadcrumbs from "@/components/Breadcrumbs";
import BookCover from "@/components/BookCover";
import GenreTag from "@/components/GenreTag";
import PunchlineCard from "@/components/PunchlineCard";
import AuthorImage from "@/components/AuthorImage";
import Link from "next/link";

interface Props {
  name: string;
  info: AuthorInfo | null;
  works: WorkMeta[];
}

export default function AuthorDetailView({ name, info, works }: Props) {
  // Genre filter for this author's works
  const genres = useMemo(() => {
    const set = new Set<Genre>();
    works.forEach((w) => set.add(w.genre));
    return Array.from(set);
  }, [works]);

  const [selectedGenre, setSelectedGenre] = useState<Genre | null>(null);

  const filteredWorks = selectedGenre
    ? works.filter((w) => w.genre === selectedGenre)
    : works;

  // Collect all punchlines from this author's works
  const allPunchlines = useMemo(() => {
    return works.flatMap((w) =>
      w.punchlines.map((pl) => ({ ...pl, work: w }))
    );
  }, [works]);

  // Show up to 8 representative punchlines
  const displayPunchlines = allPunchlines.slice(0, 8);

  return (
    <div className="min-h-dvh animate-fade-up">
      {/* Header */}
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "8px 20px 12px" }}
      >
        <div style={{ marginBottom: 6 }}>
          <Breadcrumbs items={[{ label: "ホーム", href: "/" }, { label: "作者一覧", href: "/authors" }, { label: name }]} />
        </div>
        <div className="flex items-center justify-between">
          <BackButton href="/authors" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            作者詳細
          </div>
          <div className="w-10" />
        </div>
      </div>

      {/* Author profile */}
      <div
        className="animate-fade-up"
        style={{ padding: "28px 24px 0", animationDelay: "0.05s" }}
      >
        {/* Image + Name */}
        <div className="flex items-center" style={{ gap: 16, marginBottom: 16 }}>
          <AuthorImage src={info?.image} name={name} size={80} />
          <div>
            <div className="font-mincho text-[24px] font-extrabold text-white/90" style={{ marginBottom: 2 }}>
              {name}
            </div>
            {info && (
              <>
                <div className="font-gothic text-[12px] text-white/30" style={{ marginBottom: 2 }}>
                  {info.name_kana}
                </div>
                <div className="font-gothic text-[12px] text-white/30">
                  {info.birth_year}–{info.death_year}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Genre badges */}
        <div className="flex flex-wrap" style={{ gap: 6, marginBottom: 16 }}>
          {genres.map((g) => (
            <GenreTag key={g} genre={g} />
          ))}
          <span className="font-gothic text-[11px] text-white/25" style={{ alignSelf: "center", marginLeft: 4 }}>
            {works.length}作品 / {allPunchlines.length}フレーズ
          </span>
        </div>

        {/* Description */}
        {info && (
          <div
            className="font-gothic text-[14px] leading-[2] text-white/65"
            style={{ marginBottom: 28 }}
          >
            {info.description}
          </div>
        )}

        {/* Stacked book covers as visual element */}
        <div className="flex" style={{ gap: 8, marginBottom: 16 }}>
          {works.slice(0, 5).map((w) => (
            <Link key={w.work_id} href={`/work/${w.work_id}`} className="no-underline">
              <BookCover
                gradient={w.gradient as [string, string]}
                size="sm"
                style={{ width: 52, height: 72 }}
              />
            </Link>
          ))}
        </div>

        {/* Link to meigen page */}
        <Link
          href={`/author/${encodeURIComponent(name)}/meigen`}
          className="flex items-center justify-between font-gothic no-underline rounded-xl transition-all duration-200"
          style={{
            padding: "12px 16px",
            marginBottom: 32,
            background: "rgba(162,155,254,0.06)",
            border: "1px solid rgba(162,155,254,0.15)",
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-accent)" }}>
            {name}の名言・名文集を見る
          </span>
          <span style={{ fontSize: 12, color: "var(--color-muted)" }}>
            {allPunchlines.length}選 &rarr;
          </span>
        </Link>
      </div>

      {/* Divider */}
      <div className="h-px bg-white/[0.06]" style={{ margin: "0 24px" }} />

      {/* Works section */}
      <div style={{ padding: "24px 24px 0" }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
          <div className="text-[16px] font-bold font-gothic text-white/80">
            全{filteredWorks.length}作品
          </div>
        </div>

        {/* Genre filter (only show if author has multiple genres) */}
        {genres.length > 1 && (
          <div className="flex flex-wrap" style={{ gap: 8, marginBottom: 16 }}>
            <button
              onClick={() => setSelectedGenre(null)}
              className="font-gothic text-[11px] border-none cursor-pointer rounded-full transition-colors"
              style={{
                padding: "5px 14px",
                background: selectedGenre === null ? "var(--color-accent)" : "rgba(255,255,255,0.06)",
                color: selectedGenre === null ? "#fff" : "rgba(255,255,255,0.4)",
              }}
            >
              すべて
            </button>
            {genres.map((g) => (
              <button
                key={g}
                onClick={() => setSelectedGenre(g)}
                className="font-gothic text-[11px] border-none cursor-pointer rounded-full transition-colors"
                style={{
                  padding: "5px 14px",
                  background: selectedGenre === g ? "var(--color-accent)" : "rgba(255,255,255,0.06)",
                  color: selectedGenre === g ? "#fff" : "rgba(255,255,255,0.4)",
                }}
              >
                {g}
              </button>
            ))}
          </div>
        )}

        {/* Works list */}
        <div className="flex flex-col" style={{ gap: 10 }}>
          {filteredWorks.map((w, i) => (
            <Link
              key={w.work_id}
              href={`/work/${w.work_id}`}
              className="flex items-start rounded-xl no-underline transition-transform duration-200 active:scale-[0.98] animate-fade-up"
              style={{
                padding: "14px 16px",
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.04)",
                gap: 14,
                animationDelay: `${i * 0.03}s`,
              }}
            >
              <BookCover gradient={w.gradient as [string, string]} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center" style={{ gap: 6 }}>
                  <div className="font-mincho text-[14px] text-white/80 truncate">
                    {w.title}
                  </div>
                  <GenreTag genre={w.genre} size="sm" />
                </div>
                <div
                  className="font-gothic text-[11px] text-white/35 line-clamp-2"
                  style={{ marginTop: 4, lineHeight: 1.6 }}
                >
                  {w.one_line}
                </div>
                <div className="font-gothic text-[10px] text-white/20" style={{ marginTop: 4 }}>
                  {w.year > 0 ? `${w.year}年` : ""}{w.reading_time_min > 0 ? ` / 約${w.reading_time_min}分` : ""} / {w.punchlines.length}フレーズ
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Punchlines section */}
      {displayPunchlines.length > 0 && (
        <div style={{ padding: "32px 0 0" }}>
          <div className="h-px bg-white/[0.06]" style={{ margin: "0 24px 24px" }} />
          <div className="font-gothic text-[16px] font-bold text-white/80" style={{ padding: "0 24px", marginBottom: 16 }}>
            {name}のひとふみ
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 12, padding: "0 24px 32px" }}
          >
            {displayPunchlines.map((pl) => (
              <div key={pl.id} className="flex-shrink-0" style={{ width: 160 }}>
                <PunchlineCard punchline={pl} work={pl.work} size="normal" />
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ height: 80 }} />
    </div>
  );
}
