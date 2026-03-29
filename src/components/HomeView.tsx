"use client";

import { useMemo } from "react";
import type { Work, Punchline } from "@/types/content";
import type { AutoShelf } from "@/lib/data";
import PunchlineCard from "@/components/PunchlineCard";
import Link from "next/link";
import { dateSeed, seededShuffle } from "@/lib/shuffle";

interface AuthorGroup {
  author: string;
  works: Work[];
}

interface Props {
  shelves: AutoShelf[];
  works: Work[];
  authors: AuthorGroup[];
}

export default function HomeView({ shelves, works, authors }: Props) {
  const seed = useMemo(() => dateSeed(), []);

  // 日替わりでシャッフルされた棚データ
  const displayShelves = useMemo(() => {
    return shelves.map((shelf, si) => {
      // 棚ごとにシードをずらしてシャッフル
      const shuffled = seededShuffle(shelf.punchlines, seed + si * 7919);
      // 「今日のひとふみ」は各作品から1つずつ選出
      if (si === 0) {
        const seen = new Set<string>();
        const picked: (Punchline & { work: Work })[] = [];
        for (const pl of shuffled) {
          if (!seen.has(pl.work.work_id)) {
            seen.add(pl.work.work_id);
            picked.push(pl);
          }
          if (picked.length >= 8) break;
        }
        return { ...shelf, punchlines: picked };
      }
      // 他の棚は最大8件
      return { ...shelf, punchlines: shuffled.slice(0, 8) };
    });
  }, [shelves, seed]);

  // ヒーローパンチライン（日替わり）
  const hero = displayShelves[0]?.punchlines[0];

  // 作品リストも日替わりでシャッフル
  const shuffledWorks = useMemo(
    () => seededShuffle(works, seed + 13),
    [works, seed],
  );

  // 作者リストも日替わりでシャッフル
  const shuffledAuthors = useMemo(
    () => seededShuffle(authors, seed + 31),
    [authors, seed],
  );

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between bg-[rgba(11,11,13,0.85)] backdrop-blur-[16px]"
        style={{ padding: "16px 24px" }}
      >
        <div>
          <div className="font-mincho text-xl font-extrabold tracking-wider">
            ひとふみ
          </div>
          <div className="font-gothic text-[8px] tracking-[0.2em] mt-0.5 text-white/25">
            一文から始まる読書体験
          </div>
        </div>
        <div className="flex items-center" style={{ gap: 6 }}>
          <Link href="/search" className="flex items-center justify-center rounded-lg" style={{ width: 36, height: 36, background: "rgba(255,255,255,0.05)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </Link>
          <Link href="/favorites" className="flex items-center justify-center rounded-lg" style={{ width: 36, height: 36, background: "rgba(255,255,255,0.05)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </Link>
          <Link href="/history" className="flex items-center justify-center rounded-lg" style={{ width: 36, height: 36, background: "rgba(255,255,255,0.05)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </Link>
        </div>
      </header>

      {/* Hero */}
      {hero && (
        <div
          className="animate-fade-up"
          style={{ padding: "20px 24px 28px", animationDelay: "0.05s" }}
        >
          <PunchlineCard punchline={hero} work={hero.work} size="hero" />
        </div>
      )}

      {/* Punchline shelves */}
      {displayShelves.map((shelf, si) => (
        <div
          key={shelf.title}
          className="animate-fade-up"
          style={{
            marginBottom: 32,
            animationDelay: `${0.1 + si * 0.08}s`,
          }}
        >
          <div style={{ padding: "0 24px", marginBottom: 14 }}>
            <div className="text-[15px] font-bold font-gothic">
              {shelf.title}
            </div>
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{
              gap: 14,
              padding: "0 24px",
              scrollSnapType: "x mandatory",
            }}
          >
            {shelf.punchlines.map((pl) => (
              <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                <PunchlineCard punchline={pl} work={pl.work} />
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Works shelf */}
      <div
        className="animate-fade-up"
        style={{ marginBottom: 32, animationDelay: "0.35s" }}
      >
        <div className="flex items-center justify-between" style={{ padding: "0 24px", marginBottom: 14 }}>
          <div className="text-[15px] font-bold font-gothic">作品からさがす</div>
          <Link
            href="/works"
            className="text-[12px] font-gothic no-underline"
            style={{ color: "var(--color-accent)" }}
          >
            すべて見る
          </Link>
        </div>
        <div
          className="flex overflow-x-auto hide-scrollbar"
          style={{ gap: 14, padding: "0 24px" }}
        >
          {shuffledWorks.map((w) => (
            <Link
              key={w.work_id}
              href={`/work/${w.work_id}`}
              className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97]"
            >
              <div
                className="relative overflow-hidden flex flex-col justify-end rounded-xl"
                style={{
                  width: 120,
                  height: 170,
                  background: `linear-gradient(150deg, ${w.gradient[0]}, ${w.gradient[1]})`,
                  padding: 14,
                }}
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.1) 50%, transparent 100%)",
                  }}
                />
                <div className="relative z-[1]">
                  <div className="font-mincho text-xs font-bold leading-[1.45] text-white mb-0.5">
                    {w.title}
                  </div>
                  <div className="text-[10px] text-white/60 font-gothic">
                    {w.author}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Authors shelf */}
      <div
        className="animate-fade-up"
        style={{ marginBottom: 32, animationDelay: "0.4s" }}
      >
        <div className="flex items-center justify-between" style={{ padding: "0 24px", marginBottom: 14 }}>
          <div className="text-[15px] font-bold font-gothic">作者からさがす</div>
          <Link
            href="/authors"
            className="text-[12px] font-gothic no-underline"
            style={{ color: "var(--color-accent)" }}
          >
            すべて見る
          </Link>
        </div>
        <div
          className="flex overflow-x-auto hide-scrollbar"
          style={{ gap: 12, padding: "0 24px" }}
        >
          {shuffledAuthors.map((group) => (
            <Link
              key={group.author}
              href={`/authors#${encodeURIComponent(group.author)}`}
              className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97] no-underline"
            >
              <div
                className="rounded-xl flex flex-col justify-between"
                style={{
                  width: 130,
                  height: 100,
                  padding: "14px 14px 12px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <div className="font-gothic text-[14px] font-bold text-white/70">
                  {group.author}
                </div>
                <div className="flex items-center" style={{ gap: 6 }}>
                  <div className="flex" style={{ gap: -4 }}>
                    {group.works.slice(0, 3).map((w) => (
                      <div
                        key={w.work_id}
                        className="rounded shrink-0"
                        style={{
                          width: 18,
                          height: 24,
                          background: `linear-gradient(150deg, ${w.gradient[0]}, ${w.gradient[1]})`,
                          marginRight: -2,
                        }}
                      />
                    ))}
                  </div>
                  <div className="font-gothic text-[10px] text-white/25">
                    {group.works.length}作品
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div
        className="text-center border-t border-white/[0.03]"
        style={{ padding: "32px 0 24px" }}
      >
        <div className="text-[10px] text-white/[0.12] font-gothic">
          ひとふみ — Powered by 青空文庫
        </div>
      </div>
    </div>
  );
}
