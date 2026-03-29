"use client";

import { useEffect, useMemo, useState } from "react";
import type { Work, Punchline } from "@/types/content";
import type { AutoShelf } from "@/lib/data";
import PunchlineCard from "@/components/PunchlineCard";
import BookCover from "@/components/BookCover";
import FeedbackModal from "@/components/FeedbackModal";
import Link from "next/link";
import { dateSeed, seededShuffle } from "@/lib/shuffle";
import { useUserData } from "@/contexts/UserDataContext";
import { getPersonalizedRecommendations, getContinueReading } from "@/lib/recommend";

interface AuthorGroup {
  author: string;
  works: Work[];
}

interface Props {
  shelves: AutoShelf[];
  works: Work[];
  authors: AuthorGroup[];
  openings: (Punchline & { work: Work })[];
}

export default function HomeView({ shelves, works, authors, openings }: Props) {
  const seed = useMemo(() => dateSeed(), []);
  const { favorites, history, readWorks, readingProgress, getWorkProgress, syncReadingProgress, theme, toggleTheme } = useUserData();
  const [showFeedback, setShowFeedback] = useState(false);

  // Re-sync readingProgress from localStorage on mount
  // (ReadingView uses direct localStorage writes that bypass Context)
  useEffect(() => {
    syncReadingProgress();
  }, [syncReadingProgress]);

  // パーソナライズおすすめ
  const recommendations = useMemo(
    () => getPersonalizedRecommendations(favorites, history, readWorks, 8),
    [favorites, history, readWorks],
  );

  // 続きを読む
  const continueReading = useMemo(
    () => getContinueReading(readingProgress),
    [readingProgress],
  );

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

  // 書き出しのひとふみ（日替わりシャッフル）
  const shuffledOpenings = useMemo(
    () => seededShuffle(openings, seed + 7).slice(0, 8),
    [openings, seed],
  );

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
        className="sticky top-0 z-50 flex items-center justify-between backdrop-blur-[20px]"
        style={{ padding: "16px 24px", background: theme === "light" ? "rgba(245,243,239,0.88)" : "rgba(19,19,22,0.88)" }}
      >
        <div>
          <div className="font-mincho text-xl font-extrabold tracking-wider">
            ひとふみ
          </div>
          <div className="font-gothic text-[8px] tracking-[0.2em] mt-0.5" style={{ color: theme === "light" ? "rgba(0,0,0,0.3)" : "rgba(255,255,255,0.3)" }}>
            一文から始まる読書体験
          </div>
        </div>
        <div className="flex items-center" style={{ gap: 6 }}>
          <button
            onClick={toggleTheme}
            className="flex items-center justify-center rounded-xl border-none cursor-pointer"
            style={{ width: 36, height: 36, background: theme === "light" ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.06)" }}
            aria-label={theme === "dark" ? "ライトモードに切り替え" : "ダークモードに切り替え"}
          >
            {theme === "dark" ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
          <Link href="/stats" className="flex items-center justify-center rounded-xl" style={{ width: 36, height: 36, background: "var(--color-subtle)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </Link>
          <Link href="/search" className="flex items-center justify-center rounded-xl" style={{ width: 36, height: 36, background: "var(--color-subtle)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </Link>
          <Link href="/favorites" className="flex items-center justify-center rounded-xl" style={{ width: 36, height: 36, background: "var(--color-subtle)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </Link>
          <Link href="/history" className="flex items-center justify-center rounded-xl" style={{ width: 36, height: 36, background: "var(--color-subtle)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </Link>
        </div>
      </header>

      {/* Hero — 言葉が主役のフルスクリーン */}
      {hero && (
        <div
          className="animate-fade-up"
          style={{ padding: "12px 20px 32px", animationDelay: "0.05s" }}
        >
          <Link
            href={`/punchline/${hero.id}`}
            className="block no-underline"
          >
            <BookCover
              gradient={hero.gradient as [string, string]}
              size="lg"
              style={{ width: "100%", minHeight: 280, borderRadius: 20 }}
            >
              <div style={{ padding: "40px 28px 32px" }}>
                <div
                  className="font-mincho font-bold text-white whitespace-pre-line"
                  style={{ fontSize: 26, lineHeight: 1.8, marginBottom: 20 }}
                >
                  {hero.text}
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-[11px] text-white/50 font-gothic">
                    {hero.work.author}『{hero.work.title}』
                  </div>
                  <div
                    className="text-[10px] font-gothic font-semibold rounded-full"
                    style={{
                      padding: "5px 14px",
                      background: "rgba(255,255,255,0.15)",
                      color: "rgba(255,255,255,0.85)",
                      backdropFilter: "blur(8px)",
                    }}
                  >
                    この言葉の背景を知る →
                  </div>
                </div>
              </div>
            </BookCover>
          </Link>
        </div>
      )}

      {/* Continue reading shelf */}
      {continueReading.length > 0 && (
        <div
          className="animate-fade-up"
          style={{ marginBottom: 32, animationDelay: "0.08s" }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
              続きを読む
            </div>
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 14, padding: "0 24px" }}
          >
            {continueReading.map((w) => {
              const prog = getWorkProgress(w.work_id);
              const ratio = prog
                ? prog.scrollRatio ?? (
                    prog.direction === "vertical" && prog.totalPages > 1
                      ? prog.page / (prog.totalPages - 1)
                      : 0
                  )
                : 0;
              return (
                <Link
                  key={w.work_id}
                  href={`/work/${w.work_id}/read`}
                  className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97]"
                >
                  <BookCover gradient={w.gradient as [string, string]} size="shelf">
                    <div style={{ padding: "0 14px 12px" }}>
                      <div className="font-mincho text-xs font-bold leading-[1.45] text-white mb-1">
                        {w.title}
                      </div>
                      <div className="flex items-center" style={{ gap: 6 }}>
                        <div className="flex-1 rounded-full overflow-hidden" style={{ height: 2, background: "rgba(255,255,255,0.2)" }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.round(ratio * 100)}%`,
                              background: "#55EFC4",
                            }}
                          />
                        </div>
                        <span className="text-[9px] text-white/50 font-gothic">
                          {Math.round(ratio * 100)}%
                        </span>
                      </div>
                    </div>
                  </BookCover>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Personalized recommendations shelf */}
      {recommendations.length > 0 && (
        <div
          className="animate-fade-up"
          style={{ marginBottom: 32, animationDelay: "0.09s" }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
              あなたへのおすすめ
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
            {recommendations.map((pl) => (
              <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                <PunchlineCard punchline={pl} work={pl.work} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Punchline shelves — first shelf (今日のひとふみ) */}
      {displayShelves.slice(0, 1).map((shelf, si) => (
        <div
          key={shelf.title}
          className="animate-fade-up"
          style={{
            marginBottom: 40,
            animationDelay: `${0.1 + si * 0.08}s`,
          }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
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

      {/* 書きだしのひとふみ */}
      {shuffledOpenings.length > 0 && (
        <div
          className="animate-fade-up"
          style={{ marginBottom: 40, animationDelay: "0.18s" }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
              書きだしのひとふみ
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
            {shuffledOpenings.map((pl) => (
              <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                <PunchlineCard punchline={pl} work={pl.work} href={`/work/${pl.work.work_id}`} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Remaining punchline shelves */}
      {displayShelves.slice(1).map((shelf, si) => (
        <div
          key={shelf.title}
          className="animate-fade-up"
          style={{
            marginBottom: 40,
            animationDelay: `${0.2 + si * 0.08}s`,
          }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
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
        <div className="flex items-center justify-between" style={{ padding: "0 24px", marginBottom: 16 }}>
          <div className="text-[16px] font-bold font-gothic text-text/90">作品を読む</div>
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
              <BookCover gradient={w.gradient as [string, string]} size="md">
                <div style={{ padding: "0 12px 12px" }}>
                  <div className="font-mincho text-[12px] font-bold leading-[1.45] text-white mb-0.5">
                    {w.title}
                  </div>
                  <div className="text-[10px] text-white/60 font-gothic">
                    {w.author}
                  </div>
                </div>
              </BookCover>
            </Link>
          ))}
        </div>
      </div>

      {/* Authors shelf */}
      <div
        className="animate-fade-up"
        style={{ marginBottom: 32, animationDelay: "0.4s" }}
      >
        <div className="flex items-center justify-between" style={{ padding: "0 24px", marginBottom: 16 }}>
          <div className="text-[16px] font-bold font-gothic text-text/90">作者で選ぶ</div>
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
                className="rounded-2xl flex flex-col justify-between"
                style={{
                  width: 140,
                  height: 100,
                  padding: "16px 16px 14px",
                  background: "var(--color-subtle)",
                  border: "1px solid var(--color-subtle)",
                }}
              >
                <div className="font-gothic text-[14px] font-bold text-text/80">
                  {group.author}
                </div>
                <div className="flex items-center" style={{ gap: 6 }}>
                  <div className="flex" style={{ gap: -4 }}>
                    {group.works.slice(0, 3).map((w) => (
                      <BookCover
                        key={w.work_id}
                        gradient={w.gradient as [string, string]}
                        size="sm"
                        style={{ width: 18, height: 24, marginRight: -2 }}
                      />
                    ))}
                  </div>
                  <div className="font-gothic text-[10px] text-muted">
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
        className="text-center"
        style={{ padding: "40px 24px 32px", borderTop: "1px solid var(--color-subtle)" }}
      >
        <div className="font-mincho text-[13px] text-text/20 leading-[2]" style={{ marginBottom: 16 }}>
          名作ぜんぶタダ　一文からの一踏
        </div>
        <button
          onClick={() => setShowFeedback(true)}
          className="font-gothic text-[11px] border-none cursor-pointer rounded-full"
          style={{
            color: "var(--color-muted)",
            padding: "8px 20px",
            marginBottom: 12,
            background: "var(--color-subtle)",
          }}
        >
          ご意見・不具合報告
        </button>
        <div className="text-[10px] text-text/15 font-gothic">
          ひとふみ — Powered by 青空文庫
        </div>
      </div>

      {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}
    </div>
  );
}
