"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { OpeningGroup } from "@/types/content";
import Icon from "@/components/Icon";
import SentenceItem from "@/components/SentenceItem";
import { HAIKEI_HASH } from "@/lib/feed";
import { searchKey, searchTerms } from "@/lib/searchKey";

const subscribeNothing = () => () => {};

/**
 * 書きだしの一覧。作品名・作者・書きだしの言葉（原文でも）で絞れる。
 * ブラウザの側でも組む（サーバーだけで組むと、文節ごとの区切りがページに2回入って重くなる）
 */
export default function OpeningsList({ groups }: { groups: OpeningGroup[] }) {
  const inputRef = useRef<HTMLInputElement>(null);
  // 絞った言葉は履歴に残す。一文を見て「戻る」で帰っても、絞ったままの一覧に戻る
  const kept = useSyncExternalStore(subscribeNothing, () => (window.history.state?.openingsQuery as string) ?? "", () => "");
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? kept;
  const change = (value: string) => {
    setTyped(value);
    window.history.replaceState({ ...window.history.state, openingsQuery: value }, "");
  };

  /** 探すための字。打つたびに作り直さない */
  const keyed = useMemo(
    () => groups.map((g) => ({ ...g, keys: g.items.map((i) => [i.title, i.author, i.text, i.original ?? ""].map(searchKey).join(" ")) })),
    [groups],
  );
  const terms = searchTerms(useDeferredValue(query));
  const needle = terms.join(" ");
  const shown = useMemo(
    () =>
      needle
        ? keyed
            .map(({ keys, ...g }) => ({ ...g, items: g.items.filter((_, i) => needle.split(" ").every((t) => keys[i].includes(t))) }))
            .filter((g) => g.items.length > 0)
        : groups,
    [groups, keyed, needle],
  );
  const count = shown.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <>
      <div className="wrap mt-5 lg:mt-7">
        <div className="relative max-w-[560px]">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute">
            <Icon name="search" size={18} />
          </span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => change(e.target.value)}
            placeholder="作品名、作者、おぼえている言葉"
            aria-label="作品名、作者、おぼえている言葉で書きだしをさがす"
            enterKeyHint="search"
            className="h-12 w-full appearance-none rounded-2xl border-none bg-surface pl-11 pr-12 text-[16px] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)] [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                change("");
                inputRef.current?.focus();
              }}
              className="icon-btn absolute right-1 top-1/2 -translate-y-1/2 text-mute"
              aria-label="入力を消す"
            >
              <Icon name="close" size={18} />
            </button>
          )}
        </div>

        {needle ? (
          <p className="mt-4 text-[13px] leading-[1.8] text-mute" role="status">
            {count > 0 ? (
              <>
                <span className="num">{count}</span>作
              </>
            ) : (
              "合う書きだしはありません。ことばを短くするか、別のことばでさがしてください。"
            )}
          </p>
        ) : (
          <nav className="mt-4" aria-label="ジャンル">
            <ul className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <li key={g.key}>
                  {/* 素の <a href="#…"> だと Next.js の履歴から外れ、一文から「戻る」で帰れなくなる */}
                  <Link href={`#${g.key}`} replace prefetch={false} className="chip no-underline">
                    {g.title}
                    <span className="num ml-1.5 opacity-60">{g.items.length}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>

      {shown.map((g) => (
        <section key={g.key} id={g.key} className="wrap scroll-mt-[calc(24px+var(--safe-top))] pt-10 lg:pt-16" aria-labelledby={`${g.key}-heading`}>
          {/* 長い一覧の途中でも、いまどのジャンルかが分かるように、見出しを上に残す */}
          <div className="sticky top-[calc(56px+var(--safe-top))] z-10 bg-ground py-3 lg:top-[calc(72px+var(--safe-top))]">
            <h2 id={`${g.key}-heading`} className="text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:text-[26px]">
              {g.title}
            </h2>
          </div>
          {g.note && <p className="mb-4 max-w-[40em] text-[13px] leading-[1.8] text-mute">{g.note}</p>}
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
            {g.items.map(({ id, text, original, title, author }) => (
              <SentenceItem
                key={id}
                punchline={{ id, text }}
                original={original}
                work={{ title, author }}
                href={`/punchline/${id}#${HAIKEI_HASH}`}
                prefetch={false}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
