"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import type { AuthorBrief } from "@/types/content";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import AuthorImage from "@/components/AuthorImage";
import Icon from "@/components/Icon";

type SortKey = "kana" | "count";

interface Props {
  authors: AuthorBrief[];
}

// 五十音行の先頭文字マッピング
const KANA_GROUPS = [
  { label: "あ", match: /^[あ-お]/ },
  { label: "か", match: /^[か-ご]/ },
  { label: "さ", match: /^[さ-ぞ]/ },
  { label: "た", match: /^[た-ど]/ },
  { label: "な", match: /^[な-の]/ },
  { label: "は", match: /^[は-ぽぱ-ぴぷぺ]/ },
  { label: "ま", match: /^[ま-も]/ },
  { label: "や", match: /^[や-よ]/ },
  { label: "ら", match: /^[ら-ろ]/ },
  { label: "わ", match: /^[わ-ん]/ },
  { label: "他", match: /^[^あ-ん]/ },
];

function getKanaGroup(kana: string): string {
  for (const g of KANA_GROUPS) {
    if (g.match.test(kana)) return g.label;
  }
  return "他";
}

export default function AuthorsListView({ authors }: Props) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("kana");
  const scrollRef = useRef<HTMLDivElement>(null);
  const groupRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [activeGroup, setActiveGroup] = useState<string | null>(null);

  // Sort authors
  const sorted = useMemo(() => {
    let list = authors;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.info?.name_kana ?? "").includes(q)
      );
    }
    const result = [...list];
    if (sort === "kana") {
      result.sort((a, b) => {
        const ka = a.info?.name_kana ?? a.name;
        const kb = b.info?.name_kana ?? b.name;
        return ka.localeCompare(kb, "ja");
      });
    } else {
      result.sort((a, b) => b.count - a.count);
    }
    return result;
  }, [authors, query, sort]);

  // Group by kana for index
  const groupedByKana = useMemo(() => {
    if (sort !== "kana") return null;
    const groups: { label: string; authors: AuthorBrief[] }[] = [];
    const map = new Map<string, AuthorBrief[]>();
    for (const a of sorted) {
      const kana = a.info?.name_kana ?? a.name;
      const group = getKanaGroup(kana);
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(a);
    }
    for (const g of KANA_GROUPS) {
      const items = map.get(g.label);
      if (items && items.length > 0) groups.push({ label: g.label, authors: items });
    }
    return groups;
  }, [sorted, sort]);

  // Available kana groups for the index
  const availableGroups = useMemo(() => {
    return groupedByKana?.map((g) => g.label) ?? [];
  }, [groupedByKana]);

  // Scroll to group
  const scrollToGroup = (label: string) => {
    const el = groupRefs.current[label];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Track active group on scroll
  useEffect(() => {
    if (!groupedByKana) return;
    const header = document.querySelector("header");
    const safeTop = header ? parseFloat(getComputedStyle(header).paddingTop) || 0 : 0;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveGroup(entry.target.getAttribute("data-group"));
          }
        }
      },
      { rootMargin: `-${Math.round(100 + safeTop)}px 0px -60% 0px`, threshold: 0 }
    );
    for (const g of groupedByKana) {
      const el = groupRefs.current[g.label];
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [groupedByKana]);

  const showIndex = sort === "kana" && availableGroups.length > 1;

  return (
    <div className="min-h-dvh pb-nav" ref={scrollRef}>
      <SiteHeader />

      <div className="wrap pt-6 lg:pt-12">
        <h1 className="text-[28px] font-black leading-[1.3] tracking-[0.02em] lg:text-[40px]">作者一覧</h1>
        <p className="mt-2 text-[13px] text-mute">
          <span className="num text-ink">{authors.length}</span>人の作家の作品が読めます
        </p>

        <div className="mt-6 max-w-[560px] lg:mt-8">
          <label className="flex h-12 items-center gap-2.5 rounded-full bg-surface pl-5 pr-2 focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)]">
            <Icon name="search" size={18} className="shrink-0 text-mute" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="作者名で検索"
              aria-label="作者名で検索"
              className="h-full w-full min-w-0 border-none bg-transparent text-[16px] text-ink outline-none placeholder:text-mute"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} className="icon-btn !h-9 !w-9 shrink-0" aria-label="入力を消す">
                <Icon name="close" size={16} />
              </button>
            )}
          </label>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:mt-12">
          <p className="text-[15px] font-bold">
            全<span className="num mx-0.5 text-[22px] font-medium">{sorted.length}</span>人の作者
          </p>
          <div className="flex items-center gap-1.5" role="group" aria-label="並び順">
            <span className="mr-1 text-[12px] text-mute">並び順</span>
            <button
              type="button"
              className="chip !h-8 !px-3 !text-[12px]"
              aria-pressed={sort === "kana"}
              onClick={() => setSort("kana")}
            >
              五十音順
            </button>
            <button
              type="button"
              className="chip !h-8 !px-3 !text-[12px]"
              aria-pressed={sort === "count"}
              onClick={() => setSort("count")}
            >
              作品数順
            </button>
          </div>
        </div>
      </div>

      {/* 五十音の見出しへ跳ぶ（ヘッダーの下に貼りつく） */}
      {showIndex && (
        <nav
          aria-label="五十音"
          className="sticky top-[calc(56px+var(--safe-top))] z-30 mt-4 border-b border-line bg-ground lg:top-[calc(72px+var(--safe-top))]"
        >
          <div className="hide-scrollbar overflow-x-auto">
            <div className="wrap flex w-max max-lg:min-w-full gap-1 py-2.5 lg:w-full">
              {availableGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => scrollToGroup(g)}
                  aria-current={activeGroup === g ? "true" : undefined}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mincho text-[15px] font-bold transition-colors ${
                    activeGroup === g ? "bg-ink text-on-ink" : "text-ink hover:bg-surface"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </nav>
      )}

      <div className="wrap mt-4 pb-8">
        {sorted.length === 0 ? (
          <div className="border-t border-line py-16">
            <p className="text-[15px] font-bold">該当する作者がいません</p>
            <p className="mt-2 text-[13px] text-mute">名前の一部や、ひらがなの読みでも探せます。</p>
            <button type="button" className="btn btn-line btn-sm mt-6" onClick={() => setQuery("")}>
              入力を消す
            </button>
          </div>
        ) : sort === "kana" && groupedByKana ? (
          groupedByKana.map((group) => (
            <div
              key={group.label}
              ref={(el) => {
                groupRefs.current[group.label] = el;
              }}
              data-group={group.label}
              className="scroll-mt-[calc(128px+var(--safe-top))] pt-8 first:pt-4 lg:scroll-mt-[calc(152px+var(--safe-top))] lg:pt-12"
            >
              <h2 className="mb-1 flex items-baseline gap-2">
                <span className="font-mincho text-[28px] font-extrabold leading-none lg:text-[34px]">{group.label}</span>
                <span className="text-[12px] text-mute">行</span>
              </h2>
              <div className="grid grid-cols-1 border-b border-line lg:grid-cols-2 lg:gap-x-16">
                {group.authors.map((a) => (
                  <AuthorRow key={a.name} author={a} />
                ))}
              </div>
            </div>
          ))
        ) : (
          <div className="grid grid-cols-1 border-b border-line lg:grid-cols-2 lg:gap-x-16">
            {sorted.map((a) => (
              <AuthorRow key={a.name} author={a} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** 作者の行: 肖像・名前（明朝）・生没年・作品数・紹介文の冒頭・代表作 */
function AuthorRow({ author }: { author: AuthorBrief }) {
  const rest = author.count - author.titles.length;
  return (
    <Link
      href={`/author/${encodeURIComponent(author.name)}`}
      className="press group flex gap-4 border-t border-line py-5 no-underline lg:py-6"
    >
      <span className="block shrink-0 overflow-hidden rounded-full grayscale transition-[filter] duration-300 group-hover:grayscale-0">
        <AuthorImage src={author.info?.image} name={author.name} size={56} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate font-mincho text-[18px] font-bold leading-[1.5] lg:text-[20px]">
            <span className="decoration-1 underline-offset-[5px] group-hover:underline">{author.name}</span>
          </p>
          <p className="shrink-0 text-[12px] text-mute">
            <span className="num mr-0.5 text-[15px] text-ink">{author.count}</span>作品
          </p>
        </div>
        {author.info && (
          <p className="num text-[12px] text-mute">
            {author.info.birth_year}–{author.info.death_year}
          </p>
        )}
        {author.info && (
          <p className="mt-2 line-clamp-2 text-[13px] leading-[1.75] text-mute">{author.info.description}</p>
        )}
        {author.titles.length > 0 && (
          <p className="mt-2 truncate text-[13px]">
            {author.titles.map((title) => (
              <span key={title} className="font-mincho">
                『{title}』
              </span>
            ))}
            {rest > 0 && (
              <span className="ml-1.5 text-mute">
                ほか<span className="num">{rest}</span>作品
              </span>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}
