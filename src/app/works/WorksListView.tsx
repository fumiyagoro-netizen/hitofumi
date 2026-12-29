"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import type { WorkBrief, Genre } from "@/types/content";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import GenreTag from "@/components/GenreTag";
import Icon from "@/components/Icon";
import { readingTime } from "@/lib/format";

type SortKey = "author" | "year" | "time" | "new";

const GENRES: Genre[] = ["小説", "童話", "エッセイ", "評論・思想", "詩・短歌・俳句", "戯曲"];

interface Props {
  works: WorkBrief[];
}

const noopSubscribe = () => () => {};

export default function WorksListView({ works }: Props) {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<Genre | null>(null);
  // トップの「新しく入った作品」から来たときは新しい順で開く（?sort=new）
  const urlSort = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get("sort"),
    () => null,
  );
  const [chosenSort, setSort] = useState<SortKey | null>(null);
  const sort: SortKey = chosenSort ?? (urlSort === "new" ? "new" : "author");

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
    else if (sort === "new") sorted.reverse(); // 作品一覧のうしろほど新しい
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
    { key: "new", label: "新しい順" },
  ];

  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pt-6 lg:pt-12">
        <h1 className="text-[28px] font-black leading-[1.3] tracking-[0.02em] lg:text-[40px]">作品一覧</h1>
        <p className="mt-2 text-[13px] text-mute">
          <span className="num text-ink">{works.length}</span>作品をすべて無料で読めます
        </p>

        <div className="mt-6 max-w-[560px] lg:mt-8">
          <SearchField value={query} onChange={setQuery} placeholder="タイトル・作者名で検索" />
        </div>
      </div>

      {/* ジャンル */}
      <div className="hide-scrollbar mt-4 overflow-x-auto">
        <div className="wrap flex w-max max-lg:min-w-full gap-2 lg:w-full lg:flex-wrap" role="group" aria-label="ジャンル">
          <button type="button" className="chip" aria-pressed={genre === null} onClick={() => setGenre(null)}>
            すべて
          </button>
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              className="chip"
              aria-pressed={genre === g}
              onClick={() => setGenre(genre === g ? null : g)}
            >
              {g}
              <span className="num ml-1.5 opacity-60">{genreCounts[g]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 件数と並び順 */}
      <div className="wrap mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:mt-12">
        <p className="text-[15px] font-bold">
          <span className="num mr-0.5 text-[22px] font-medium">{filtered.length}</span>作品
        </p>
        <div className="flex items-center gap-1.5" role="group" aria-label="並び順">
          <span className="mr-1 text-[12px] text-mute">並び順</span>
          {sortOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="chip !h-8 !px-3 !text-[12px]"
              aria-pressed={sort === opt.key}
              onClick={() => setSort(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 作品 */}
      <div className="wrap mt-4">
        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 border-b border-line lg:grid-cols-2 lg:gap-x-16">
            {filtered.map((w) => (
              <WorkListRow key={w.work_id} work={w} />
            ))}
          </div>
        ) : (
          <div className="border-t border-line py-16">
            <p className="text-[15px] font-bold">該当する作品がありません</p>
            <p className="mt-2 text-[13px] text-mute">ことばを短くするか、ジャンルを「すべて」にしてみてください。</p>
            <button
              type="button"
              className="btn btn-line btn-sm mt-6"
              onClick={() => {
                setQuery("");
                setGenre(null);
              }}
            >
              条件をクリア
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 作品の行（一覧用）: 題名（明朝）・作者・ジャンル・発表年・ひとこと・読む時間。
 * 行全体が作品ページへのリンク。作者名だけは作家ページへ。
 */
export function WorkListRow({ work, showAuthor = true }: { work: WorkBrief; showAuthor?: boolean }) {
  const t = readingTime(work.reading_time_min);
  return (
    <div className="press group relative flex gap-4 border-t border-line py-5 lg:py-6">
      <div className="min-w-0 flex-1">
        <p className="font-mincho text-[18px] font-bold leading-[1.5] lg:text-[20px]">
          <Link
            href={`/work/${work.work_id}`}
            className="no-underline decoration-1 underline-offset-[5px] after:absolute after:inset-0 group-hover:underline"
          >
            {work.title}
          </Link>
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-mute">
          {showAuthor && (
            <Link
              href={`/author/${encodeURIComponent(work.author)}`}
              className="relative z-10 text-ink no-underline underline-offset-4 hover:underline"
            >
              {work.author}
            </Link>
          )}
          <GenreTag genre={work.genre} size="sm" />
          {work.year > 0 && (
            <span>
              <span className="num">{work.year}</span>年
            </span>
          )}
        </div>
        {work.one_line && <p className="mt-2 line-clamp-1 text-[13px] leading-[1.6] text-mute">{work.one_line}</p>}
      </div>
      <p className="shrink-0 pt-0.5 text-[12px] text-mute">
        <span className="num mr-0.5 text-[20px] font-medium text-ink">{t.value}</span>
        {t.unit}
      </p>
    </div>
  );
}

function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex h-12 items-center gap-2.5 rounded-full bg-surface pl-5 pr-2 focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)]">
      <Icon name="search" size={18} className="shrink-0 text-mute" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full w-full min-w-0 border-none bg-transparent text-[16px] text-ink outline-none placeholder:text-mute"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} className="icon-btn !h-9 !w-9 shrink-0" aria-label="入力を消す">
          <Icon name="close" size={16} />
        </button>
      )}
    </label>
  );
}
