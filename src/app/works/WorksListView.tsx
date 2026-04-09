"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { WorkMeta, Genre } from "@/types/content";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import BookCover from "@/components/BookCover";
import GenreTag from "@/components/GenreTag";

type SortKey = "author" | "year" | "time";

const GENRES: Genre[] = ["小説", "童話", "エッセイ", "評論・思想", "詩・短歌・俳句", "戯曲"];

interface Props {
  works: WorkMeta[];
}

export default function WorksListView({ works }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<Genre | null>(null);
  const [sort, setSort] = useState<SortKey>("author");

  const filtered = useMemo(() => {
    let list = works;
    // Filter by genre
    if (genre) list = list.filter((w) => w.genre === genre);
    // Filter by search query
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (w) =>
          w.title.toLowerCase().includes(q) ||
          w.author.toLowerCase().includes(q) ||
          w.one_line.toLowerCase().includes(q)
      );
    }
    // Sort
    const sorted = [...list];
    if (sort === "author") sorted.sort((a, b) => a.author.localeCompare(b.author, "ja"));
    else if (sort === "year") sorted.sort((a, b) => a.year - b.year);
    else if (sort === "time") sorted.sort((a, b) => a.reading_time_min - b.reading_time_min);
    return sorted;
  }, [works, query, genre, sort]);

  // Compute genre counts for tabs
  const genreCounts = useMemo(() => {
    const base = query.trim()
      ? works.filter((w) => {
          const q = query.trim().toLowerCase();
          return w.title.toLowerCase().includes(q) || w.author.toLowerCase().includes(q) || w.one_line.toLowerCase().includes(q);
        })
      : works;
    const counts: Record<string, number> = {};
    for (const g of GENRES) counts[g] = 0;
    for (const w of base) counts[w.genre] = (counts[w.genre] || 0) + 1;
    return counts;
  }, [works, query]);

  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "author", label: "著者名" },
    { key: "year", label: "年代" },
    { key: "time", label: "読了時間" },
  ];

  return (
    <div className="min-h-dvh">
      {/* Sticky header */}
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.92)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px 0" }}
      >
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <BackButton href="/" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            作品一覧
          </div>
          <div className="w-10" />
        </div>

        {/* Search bar */}
        <div
          className="rounded-xl"
          style={{
            marginBottom: 10,
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <div className="flex items-center" style={{ padding: "0 14px", gap: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="タイトル・作者名で検索"
              className="font-gothic text-[13px] text-white/80 bg-transparent border-none outline-none w-full placeholder:text-white/20"
              style={{ padding: "10px 0" }}
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="text-white/30 bg-transparent border-none cursor-pointer text-[16px] p-0"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Genre filter tabs */}
        <div
          className="flex overflow-x-auto hide-scrollbar"
          style={{ gap: 6, paddingBottom: 10 }}
        >
          <button
            onClick={() => setGenre(null)}
            className="font-gothic text-[11px] border-none cursor-pointer rounded-full shrink-0 transition-colors"
            style={{
              padding: "5px 14px",
              background: genre === null ? "var(--color-accent)" : "rgba(255,255,255,0.06)",
              color: genre === null ? "#fff" : "rgba(255,255,255,0.4)",
            }}
          >
            すべて
          </button>
          {GENRES.map((g) => (
            <button
              key={g}
              onClick={() => setGenre(genre === g ? null : g)}
              className="font-gothic text-[11px] border-none cursor-pointer rounded-full shrink-0 transition-colors"
              style={{
                padding: "5px 14px",
                background: genre === g ? "var(--color-accent)" : "rgba(255,255,255,0.06)",
                color: genre === g ? "#fff" : "rgba(255,255,255,0.4)",
              }}
            >
              {g}
              <span className="text-[10px] ml-1 opacity-50">{genreCounts[g]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Sort + count bar */}
      <div
        className="flex items-center justify-between"
        style={{ padding: "14px 20px 8px" }}
      >
        <div className="text-[14px] font-bold font-gothic text-white/70">
          {filtered.length}作品
        </div>
        <div className="flex" style={{ gap: 4 }}>
          {sortOptions.map((opt) => (
            <button
              key={opt.key}
              onClick={() => setSort(opt.key)}
              className="font-gothic text-[10px] border-none cursor-pointer rounded transition-colors"
              style={{
                padding: "3px 10px",
                background: sort === opt.key ? "rgba(255,255,255,0.1)" : "transparent",
                color: sort === opt.key ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.25)",
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Works list */}
      <div style={{ padding: "0 20px 80px" }}>
        <div className="flex flex-col" style={{ gap: 10 }}>
          {filtered.map((w, i) => (
            <Link
              key={w.work_id}
              href={`/work/${w.work_id}`}
              className="flex items-start rounded-xl no-underline transition-transform duration-200 active:scale-[0.98] animate-fade-up"
              style={{
                padding: "14px 16px",
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.04)",
                gap: 14,
                animationDelay: `${Math.min(i * 0.02, 0.5)}s`,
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
                <span
                  role="link"
                  className="font-gothic text-[11px] cursor-pointer hover:underline"
                  style={{ color: "rgba(255,255,255,0.35)", marginTop: 2, display: "inline-block" }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    router.push(`/author/${encodeURIComponent(w.author)}`);
                  }}
                >
                  {w.author}
                </span>
                <div
                  className="font-gothic text-[11px] text-white/30 line-clamp-1"
                  style={{ marginTop: 3, lineHeight: 1.5 }}
                >
                  {w.one_line}
                </div>
                <div className="font-gothic text-[10px] text-white/20" style={{ marginTop: 3 }}>
                  {w.year > 0 ? `${w.year}年` : ""}{w.reading_time_min > 0 ? ` / 約${w.reading_time_min}分` : ""} / {w.punchlines.length}フレーズ
                </div>
              </div>
            </Link>
          ))}
          {filtered.length === 0 && (
            <div className="text-center font-gothic text-[13px] text-white/30" style={{ padding: "40px 0" }}>
              該当する作品がありません
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
