"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import type { WorkMeta, AuthorInfo } from "@/types/content";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import BookCover from "@/components/BookCover";
import GenreTag from "@/components/GenreTag";
import AuthorImage from "@/components/AuthorImage";

type SortKey = "kana" | "count";

interface AuthorEntry {
  name: string;
  info: AuthorInfo | undefined;
  works: WorkMeta[];
}

interface Props {
  authors: AuthorEntry[];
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
      result.sort((a, b) => b.works.length - a.works.length);
    }
    return result;
  }, [authors, query, sort]);

  // Group by kana for index
  const groupedByKana = useMemo(() => {
    if (sort !== "kana") return null;
    const groups: { label: string; authors: AuthorEntry[] }[] = [];
    const map = new Map<string, AuthorEntry[]>();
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
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveGroup(entry.target.getAttribute("data-group"));
          }
        }
      },
      { rootMargin: "-100px 0px -60% 0px", threshold: 0 }
    );
    for (const g of groupedByKana) {
      const el = groupRefs.current[g.label];
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [groupedByKana]);

  return (
    <div className="min-h-dvh" ref={scrollRef}>
      {/* Sticky header */}
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.92)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px 0" }}
      >
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <BackButton href="/" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            作者一覧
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
              placeholder="作者名で検索"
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

        {/* Sort toggle */}
        <div className="flex" style={{ gap: 4, paddingBottom: 10 }}>
          <button
            onClick={() => setSort("kana")}
            className="font-gothic text-[11px] border-none cursor-pointer rounded-full transition-colors"
            style={{
              padding: "5px 14px",
              background: sort === "kana" ? "var(--color-accent)" : "rgba(255,255,255,0.06)",
              color: sort === "kana" ? "#fff" : "rgba(255,255,255,0.4)",
            }}
          >
            五十音順
          </button>
          <button
            onClick={() => setSort("count")}
            className="font-gothic text-[11px] border-none cursor-pointer rounded-full transition-colors"
            style={{
              padding: "5px 14px",
              background: sort === "count" ? "var(--color-accent)" : "rgba(255,255,255,0.06)",
              color: sort === "count" ? "#fff" : "rgba(255,255,255,0.4)",
            }}
          >
            作品数順
          </button>
        </div>
      </div>

      {/* Count */}
      <div style={{ padding: "14px 20px 8px" }}>
        <div className="text-[14px] font-bold font-gothic text-white/70">
          全{sorted.length}人の作者
        </div>
      </div>

      {/* Content area with side index */}
      <div className="relative" style={{ padding: "0 20px 80px" }}>
        {/* Kana side index */}
        {sort === "kana" && availableGroups.length > 1 && (
          <div
            className="fixed z-20 flex flex-col items-center"
            style={{ right: 4, top: "50%", transform: "translateY(-50%)", gap: 2 }}
          >
            {availableGroups.map((g) => (
              <button
                key={g}
                onClick={() => scrollToGroup(g)}
                className="font-gothic border-none cursor-pointer rounded-full transition-colors"
                style={{
                  width: 24,
                  height: 24,
                  padding: 0,
                  fontSize: 10,
                  lineHeight: "24px",
                  textAlign: "center",
                  background: activeGroup === g ? "var(--color-accent)" : "transparent",
                  color: activeGroup === g ? "#fff" : "rgba(255,255,255,0.3)",
                }}
              >
                {g}
              </button>
            ))}
          </div>
        )}

        {/* Author list */}
        <div className="flex flex-col" style={{ gap: 8, paddingRight: sort === "kana" ? 28 : 0 }}>
          {sort === "kana" && groupedByKana
            ? groupedByKana.map((group) => (
                <div
                  key={group.label}
                  ref={(el) => { groupRefs.current[group.label] = el; }}
                  data-group={group.label}
                >
                  {/* Group header */}
                  <div
                    className="font-gothic text-[12px] font-bold sticky top-[110px] z-[5] bg-[rgba(19,19,22,0.85)] backdrop-blur-[10px]"
                    style={{
                      color: "var(--color-accent)",
                      padding: "8px 0 6px",
                      marginBottom: 6,
                    }}
                  >
                    {group.label}行
                  </div>
                  <div className="flex flex-col" style={{ gap: 8 }}>
                    {group.authors.map((a) => (
                      <AuthorCard key={a.name} author={a} />
                    ))}
                  </div>
                </div>
              ))
            : sorted.map((a) => (
                <AuthorCard key={a.name} author={a} />
              ))}
        </div>
      </div>
    </div>
  );
}

function AuthorCard({ author }: { author: AuthorEntry }) {
  return (
    <Link
      href={`/author/${encodeURIComponent(author.name)}`}
      className="rounded-xl no-underline transition-transform duration-200 active:scale-[0.98] block"
      style={{
        padding: "14px 16px",
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.04)",
      }}
    >
      <div className="flex items-center" style={{ gap: 12, marginBottom: 8 }}>
        <AuthorImage src={author.info?.image} name={author.name} size={48} />
        <div className="flex-1 min-w-0">
          <div className="font-gothic text-[15px] font-bold text-white/80">
            {author.name}
          </div>
          {author.info && (
            <div className="font-gothic text-[10px] text-white/25" style={{ marginTop: 2 }}>
              {author.info.birth_year}–{author.info.death_year}
            </div>
          )}
        </div>
        <div className="font-gothic text-[11px] text-white/25 shrink-0">
          {author.works.length}作品
        </div>
      </div>

      {/* Description excerpt */}
      {author.info && (
        <div
          className="font-gothic text-[11px] text-white/30 line-clamp-2"
          style={{ marginBottom: 10, lineHeight: 1.7 }}
        >
          {author.info.description}
        </div>
      )}

      {/* Works preview */}
      <div className="flex items-center" style={{ gap: 6 }}>
        {author.works.slice(0, 4).map((w) => (
          <BookCover
            key={w.work_id}
            gradient={w.gradient as [string, string]}
            size="sm"
            style={{ width: 32, height: 44 }}
          />
        ))}
        <div className="flex flex-col" style={{ gap: 2, marginLeft: 4 }}>
          {author.works.slice(0, 2).map((w) => (
            <div key={w.work_id} className="flex items-center" style={{ gap: 4 }}>
              <span className="font-mincho text-[11px] text-white/50 truncate" style={{ maxWidth: 120 }}>
                {w.title}
              </span>
              <GenreTag genre={w.genre} size="sm" />
            </div>
          ))}
          {author.works.length > 2 && (
            <span className="font-gothic text-[10px] text-white/20">
              ほか{author.works.length - 2}作品
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
