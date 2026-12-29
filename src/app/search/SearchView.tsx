"use client";

import { useState, useMemo, useRef, useEffect, Suspense } from "react";
import type { FeedItem, WorkBrief } from "@/types/content";
import { useFeed } from "@/lib/useFeed";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SentenceItem from "@/components/SentenceItem";
import WorkRow from "@/components/WorkRow";
import Icon from "@/components/Icon";
import FeedStatus from "@/components/FeedStatus";

interface Props {
  allWorks: WorkBrief[];
  /** 入力のきっかけに出す、一文に多い感情のことば */
  suggestions: string[];
}

/** 一度に出す一文の数 */
const PUNCHLINES_SHOWN = 20;

function SearchViewInner({ allWorks, suggestions }: Props) {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  // 一文は、画面が出てから読み込む。読み終わるまでは、作品だけで結果を出す
  const { feed, failed, retry } = useFeed(true);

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
    if (!debouncedQuery) return { punchlines: [] as FeedItem[], works: [] };
    const q = debouncedQuery.toLowerCase();

    const punchlines = (feed ?? [])
      .filter(({ punchline: { text, emotion, situation } }) => [text, emotion, situation].some((s) => s.toLowerCase().includes(q)))
      .slice(0, PUNCHLINES_SHOWN);

    const works = allWorks.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        w.author.toLowerCase().includes(q) ||
        w.one_line.toLowerCase().includes(q),
    );

    return { punchlines, works };
  }, [debouncedQuery, feed, allWorks]);

  const hasResults = results.punchlines.length > 0 || results.works.length > 0;

  const pickSuggestion = (word: string) => {
    setQuery(word);
    inputRef.current?.focus();
  };

  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pt-6 lg:pt-14">
        <h1 className="text-[32px] font-black leading-[1.3] tracking-[0.02em] lg:text-[48px]">さがす</h1>

        <div className="relative mt-5 max-w-[720px] lg:mt-8">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute">
            <Icon name="search" size={18} />
          </span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="作品名、作者、感情でさがす"
            aria-label="作品名、作者、感情でさがす"
            enterKeyHint="search"
            className="h-14 w-full appearance-none rounded-2xl border-none bg-surface pl-11 pr-12 text-[16px] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)] [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="icon-btn absolute right-2 top-1/2 -translate-y-1/2 text-mute"
              aria-label="入力を消す"
            >
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="wrap pt-8 lg:pt-12">
        {!debouncedQuery ? (
          <Suggestions words={suggestions} onPick={pickSuggestion} label="感情のことばから" />
        ) : !hasResults && !feed ? (
          <div className="max-w-[720px]">
            <FeedStatus failed={failed} onRetry={retry} />
          </div>
        ) : !hasResults ? (
          <div className="max-w-[720px]">
            <p className="text-[20px] font-bold leading-[1.6]">
              「{debouncedQuery}」に合う作品・一文はありません
            </p>
            <p className="mt-2 text-[14px] leading-[1.9] text-mute">ことばを短くするか、別のことばでさがしてください。</p>
            <div className="mt-8">
              <Suggestions words={suggestions} onPick={pickSuggestion} label="感情のことばから" />
            </div>
          </div>
        ) : (
          <div className="grid gap-14 lg:grid-cols-2 lg:gap-x-16">
            {/* Works results */}
            {results.works.length > 0 && (
              <section className={feed && results.punchlines.length === 0 ? "max-w-[720px] lg:col-span-2" : ""}>
                <h2 className="mb-2 text-[15px] font-black">
                  作品
                  <span className="num ml-2 font-medium text-mute">{results.works.length}</span>
                </h2>
                <div>
                  {results.works.map((w) => (
                    <WorkRow key={w.work_id} work={w} note={w.genre} />
                  ))}
                </div>
              </section>
            )}

            {!feed && (
              <section>
                <h2 className="mb-2 text-[15px] font-black">一文</h2>
                <FeedStatus failed={failed} onRetry={retry} />
              </section>
            )}

            {/* Punchline results */}
            {results.punchlines.length > 0 && (
              <section className={results.works.length === 0 ? "lg:col-span-2" : ""}>
                <h2 className="mb-2 text-[15px] font-black">
                  一文
                  <span className="num ml-2 font-medium text-mute">{results.punchlines.length}</span>
                </h2>
                <div className={results.works.length === 0 ? "grid lg:grid-cols-2 lg:gap-x-16" : ""}>
                  {results.punchlines.map(({ punchline, work }) => (
                    <SentenceItem key={punchline.id} punchline={punchline} work={work} size="sm" />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Suggestions({ words, onPick, label }: { words: string[]; onPick: (w: string) => void; label: string }) {
  if (words.length === 0) return null;
  return (
    <section>
      <h2 className="text-[13px] font-bold">{label}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {words.map((w) => (
          <button key={w} type="button" className="chip" onClick={() => onPick(w)}>
            {w}
          </button>
        ))}
      </div>
    </section>
  );
}

export default function SearchView(props: Props) {
  return (
    <Suspense>
      <SearchViewInner {...props} />
    </Suspense>
  );
}
