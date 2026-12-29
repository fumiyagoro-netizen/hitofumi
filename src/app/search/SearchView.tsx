"use client";

import { useState, useMemo, useRef, useEffect, Suspense } from "react";
import type { FeedItem, WorkBrief } from "@/types/content";
import { useFeed } from "@/lib/useFeed";
import { loadSources, readySources } from "@/lib/feed";
import { sourceShortName } from "@/lib/genbun";
import { searchKey, searchTerms } from "@/lib/searchKey";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SentenceItem from "@/components/SentenceItem";
import WorkRow from "@/components/WorkRow";
import Icon from "@/components/Icon";
import FeedStatus from "@/components/FeedStatus";

interface Props {
  allWorks: WorkBrief[];
  /** 作品のタグ（「恋愛 孤独」のように並べたもの。作品の id → タグ） */
  tags: Record<string, string>;
  /** 入力のきっかけに出す、一文に多い感情のことば */
  suggestions: string[];
}

/** 一度に出す一文の数。「もっと見る」で、同じ数ずつ足す */
const STEP = 20;
/** はじめに出す作品の数。「もっと見る」で全部出す */
const WORKS_FIRST = 10;

/** 「もっと見る」で開いた分は履歴に残し、「戻る」で帰ったときに同じ所まで出す */
function keepOpened(opened: { shown?: number; allWorksShown?: boolean }) {
  window.history.replaceState({ ...window.history.state, searchOpened: { ...window.history.state?.searchOpened, ...opened } }, "");
}

function SearchViewInner({ allWorks, tags, suggestions }: Props) {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  // 一文は、画面が出てから読み込む。読み終わるまでは、作品だけで結果を出す
  const { feed, failed, retry } = useFeed(true);

  // 原文の言葉（「石炭をば」など）でも探せるように、もとの文も読み込む。読めなくても、ほかの検索はそのまま使える
  const [sources, setSources] = useState(readySources);
  useEffect(() => {
    let alive = true;
    loadSources().then(
      (s) => alive && setSources(s),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);

  /** 出している一文の数 */
  const [shown, setShown] = useState<number>(() => (typeof window === "undefined" ? null : window.history.state?.searchOpened?.shown) ?? STEP);
  const [allWorksShown, setAllWorksShown] = useState<boolean>(() => (typeof window === "undefined" ? null : window.history.state?.searchOpened?.allWorksShown) ?? false);

  // はじめから入力できるようにする。結果から「戻る」で帰ったときは、見ていた所を動かさない
  useEffect(() => {
    if (!initialQuery) inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 打ち終わるのを待ってから探す。言葉は番地に残し、一文や作品から「戻る」で帰っても、結果が消えないようにする
  useEffect(() => {
    const timer = setTimeout(() => {
      const q = query.trim();
      if (q === debouncedQuery) return;
      setDebouncedQuery(q);
      setShown(STEP);
      setAllWorksShown(false);
      window.history.replaceState(null, "", q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    }, 200);
    return () => clearTimeout(timer);
  }, [query, debouncedQuery]);

  /** 一文ごとの、探すための字。打つたびに作り直さない */
  const index = useMemo(
    () =>
      (feed ?? []).map((item) => {
        const { id, text, emotion, situation } = item.punchline;
        return {
          item,
          text: searchKey(text),
          original: searchKey(sources?.[id] ?? ""),
          mood: `${searchKey(emotion)} ${searchKey(situation)}`,
          work: `${searchKey(item.work.title)} ${searchKey(item.work.author)}`,
        };
      }),
    [feed, sources],
  );
  const workIndex = useMemo(
    () =>
      allWorks.map((work) => {
        const name = [work.title, work.author].map(searchKey).join(" ");
        return { work, name, key: [name, ...[work.one_line, work.genre, tags[work.work_id] ?? ""].map(searchKey)].join(" ") };
      }),
    [allWorks, tags],
  );

  const results = useMemo(() => {
    const terms = searchTerms(debouncedQuery);
    if (terms.length === 0) return { punchlines: [], works: [] };

    // 言葉を並べたら、全部に合うものだけ。「漱石 猫」のように作者や作品名と並べてもよい（1つだけのときは、作品のほうに出る）
    const seen = new Set<string>();
    const punchlines: { item: FeedItem; original?: string }[] = [];
    for (const { item, text, original, mood, work } of index) {
      const words = [text, original, mood].join(" ");
      if (!terms.some((t) => words.includes(t))) continue;
      if (!terms.every((t) => words.includes(t) || work.includes(t))) continue;
      // 書きだしと同じ文が、ふつうの一文にもあるときは1つにする
      const key = `${item.work.work_id} ${text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const byOriginal = terms.some((t) => original.includes(t) && !text.includes(t));
      punchlines.push({ item, original: byOriginal ? sources?.[item.punchline.id] : undefined });
    }

    // 題や作者に合うものを先に、あらすじ・種類・タグ（恋愛など）に合うものを後に並べる
    const found = workIndex.filter(({ key }) => terms.every((t) => key.includes(t)));
    const named = ({ name }: { name: string }) => terms.every((t) => name.includes(t));
    const works = [...found.filter(named), ...found.filter((w) => !named(w))].map(({ work }) => work);
    return { punchlines, works };
  }, [debouncedQuery, index, workIndex, sources]);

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
            placeholder="作品名、作者、おぼえている言葉"
            aria-label="作品名、作者、おぼえている言葉でさがす"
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
          <div className="grid grid-cols-1 gap-14 lg:grid-cols-2 lg:gap-x-16">
            {/* Works results */}
            {results.works.length > 0 && (
              <section className={feed && results.punchlines.length === 0 ? "max-w-[720px] lg:col-span-2" : ""}>
                <h2 className="mb-2 text-[15px] font-black">
                  作品
                  <span className="num ml-2 font-medium text-mute">{results.works.length}</span>
                </h2>
                <div>
                  {results.works.slice(0, allWorksShown ? undefined : WORKS_FIRST).map((w) => (
                    <WorkRow key={w.work_id} work={w} note={w.genre} />
                  ))}
                </div>
                {!allWorksShown && results.works.length > WORKS_FIRST && (
                  <button
                    type="button"
                    onClick={() => {
                      setAllWorksShown(true);
                      keepOpened({ allWorksShown: true });
                    }}
                    className="btn btn-quiet btn-sm mt-6"
                  >
                    もっと見る
                    <span className="num font-medium opacity-60">あと{results.works.length - WORKS_FIRST}</span>
                  </button>
                )}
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
                <div className={results.works.length === 0 ? "grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16" : ""}>
                  {results.punchlines.slice(0, shown).map(({ item: { punchline, work }, original }) => (
                    <SentenceItem
                      key={punchline.id}
                      punchline={punchline}
                      work={work}
                      size="sm"
                      original={original}
                      originalLabel={sourceShortName(work.work_id)}
                    />
                  ))}
                </div>
                {results.punchlines.length > shown && (
                  <button
                    type="button"
                    onClick={() => {
                      setShown(shown + STEP);
                      keepOpened({ shown: shown + STEP });
                    }}
                    className="btn btn-quiet btn-sm mt-6"
                  >
                    もっと見る
                    <span className="num font-medium opacity-60">あと{results.punchlines.length - shown}</span>
                  </button>
                )}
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
