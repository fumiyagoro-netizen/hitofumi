"use client";

import { useState, useMemo, useRef, useEffect, Suspense } from "react";
import type { Punchline, WorkMeta } from "@/types/content";
import { useSearchParams } from "next/navigation";
import PunchlineCard from "@/components/PunchlineCard";
import GenreTag from "@/components/GenreTag";
import BackButton from "@/components/BackButton";
import Link from "next/link";

interface Props {
  allPunchlines: (Punchline & { work: WorkMeta })[];
  allWorks: WorkMeta[];
}

function SearchViewInner({ allPunchlines, allWorks }: Props) {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Debounce
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const results = useMemo(() => {
    if (!debouncedQuery) return { punchlines: [], works: [] };
    const q = debouncedQuery.toLowerCase();

    const punchlines = allPunchlines.filter(
      (pl) =>
        pl.text.toLowerCase().includes(q) ||
        pl.emotion.toLowerCase().includes(q) ||
        pl.situation.toLowerCase().includes(q),
    ).slice(0, 20);

    const works = allWorks.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        w.author.toLowerCase().includes(q) ||
        w.one_line.toLowerCase().includes(q),
    );

    return { punchlines, works };
  }, [debouncedQuery, allPunchlines, allWorks]);

  const hasResults = results.punchlines.length > 0 || results.works.length > 0;

  return (
    <div className="min-h-dvh">
      {/* Header with search input */}
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center" style={{ gap: 12 }}>
          <BackButton href="/" />
          <div className="flex-1 relative">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="作品名、作者、感情で検索..."
              className="w-full rounded-lg font-gothic text-[14px] text-white/80 placeholder:text-white/20 outline-none border-none"
              style={{
                padding: "10px 14px 10px 36px",
                background: "rgba(255,255,255,0.06)",
              }}
            />
            <svg
              className="absolute top-1/2 -translate-y-1/2"
              style={{ left: 12 }}
              width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeLinecap="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
        </div>
      </div>

      <div style={{ padding: "16px 20px 80px" }}>
        {!debouncedQuery ? (
          <div className="flex flex-col items-center" style={{ padding: "60px 20px" }}>
            <div className="text-[40px] mb-4" style={{ opacity: 0.1 }}>🔍</div>
            <div className="font-gothic text-[13px] text-white/20 text-center">
              作品名、作者名、感情キーワードで<br />ひとふみや作品を検索できます
            </div>
          </div>
        ) : !hasResults ? (
          <div className="flex flex-col items-center" style={{ padding: "60px 20px" }}>
            <div className="font-gothic text-[14px] text-white/30 text-center">
              「{debouncedQuery}」の検索結果はありません
            </div>
          </div>
        ) : (
          <>
            {/* Works results */}
            {results.works.length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <div className="font-gothic text-[12px] text-white/25 font-bold" style={{ marginBottom: 12 }}>
                  作品（{results.works.length}件）
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {results.works.map((w) => (
                    <Link
                      key={w.work_id}
                      href={`/work/${w.work_id}`}
                      className="flex items-center rounded-xl no-underline transition-transform duration-200 active:scale-[0.98]"
                      style={{
                        padding: "12px 14px",
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.04)",
                        gap: 12,
                      }}
                    >
                      <div
                        className="rounded-lg shrink-0"
                        style={{
                          width: 40,
                          height: 54,
                          background: `linear-gradient(150deg, ${w.gradient[0]}, ${w.gradient[1]})`,
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center" style={{ gap: 6 }}>
                          <div className="font-mincho text-[14px] text-white/80 truncate">
                            {w.title}
                          </div>
                          <GenreTag genre={w.genre} size="sm" />
                        </div>
                        <div className="font-gothic text-[11px] text-white/30" style={{ marginTop: 2 }}>
                          {w.author}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Punchline results */}
            {results.punchlines.length > 0 && (
              <div>
                <div className="font-gothic text-[12px] text-white/25 font-bold" style={{ marginBottom: 12 }}>
                  ひとふみ（{results.punchlines.length}件）
                </div>
                <div className="grid grid-cols-2" style={{ gap: 12 }}>
                  {results.punchlines.map((pl) => (
                    <PunchlineCard key={pl.id} punchline={pl} work={pl.work} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function SearchView(props: Props) {
  return (
    <Suspense>
      <SearchViewInner {...props} />
    </Suspense>
  );
}
