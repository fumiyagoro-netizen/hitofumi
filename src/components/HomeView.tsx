"use client";

import { useEffect, useMemo, useState } from "react";
import type { WorkMeta, Punchline, AuthorInfo } from "@/types/content";
import type { AutoShelf } from "@/types/content";
import PunchlineCard from "@/components/PunchlineCard";
import BookCover from "@/components/BookCover";
import GenreTag from "@/components/GenreTag";
import FeedbackModal from "@/components/FeedbackModal";
import WorkRequestModal from "@/components/WorkRequestModal";
import AuthorImage from "@/components/AuthorImage";
import LazySection from "@/components/LazySection";
import Link from "next/link";
import { dateSeed, seededShuffle, randomShuffle } from "@/lib/shuffle";

/** セクション内で著者が重複しないようにフィルタする */
function uniqueByAuthor<T extends { work: { author: string } }>(items: T[], limit: number): T[] {
  const result: T[] = [];
  const usedAuthors = new Set<string>();
  for (const item of items) {
    if (usedAuthors.has(item.work.author)) continue;
    usedAuthors.add(item.work.author);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}
import { useUserData } from "@/contexts/UserDataContext";
import { getContinueReading, getRecommendedOpenings, getRecommendedToday } from "@/lib/recommend";
import Onboarding from "@/components/Onboarding";

interface AuthorGroup {
  name: string;
  info: AuthorInfo | undefined;
  works: WorkMeta[];
}

interface Props {
  shelves: AutoShelf[];
  works: WorkMeta[];
  allPunchlines: (Punchline & { work: WorkMeta })[];
  authors: AuthorGroup[];
  openings: (Punchline & { work: WorkMeta })[];
  shortWorks: WorkMeta[];
  mediumWorks: WorkMeta[];
  defaultToday: (Punchline & { work: WorkMeta })[];
  defaultOpenings: (Punchline & { work: WorkMeta })[];
}

export default function HomeView({ shelves, works, allPunchlines, authors, openings, shortWorks, mediumWorks, defaultToday, defaultOpenings }: Props) {
  const { isLoaded, favorites, history, readWorks, readingProgress, getWorkProgress, syncReadingProgress } = useUserData();
  const [showFeedback, setShowFeedback] = useState(false);
  const [showWorkRequest, setShowWorkRequest] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  useEffect(() => {
    if (isLoaded) syncReadingProgress();
  }, [isLoaded, syncReadingProgress]);

  // クライアント側の当日seed（mountedがtrueになってから使う）
  const clientSeed = useMemo(() => dateSeed(), []);

  // 冒頭以外のパンチライン（メモ化）
  const nonOpeningPunchlines = useMemo(
    () => allPunchlines.filter(pl => pl.position !== "冒頭"),
    [allPunchlines],
  );

  // 続きを読む
  const continueReading = useMemo(
    () => getContinueReading(readingProgress, works),
    [readingProgress, works],
  );

  // 今日のひとふみ（localStorage読込完了後にクライアントseedで再計算 — SSGキャッシュの日付に依存しない）
  const todayPunchlines = useMemo(() => {
    const TARGET = 9;
    if (!isLoaded) return defaultToday; // SSR/ハイドレーション中・データ未読込時はサーバー値をそのまま使用

    // レコメンド結果を取得（著者重複なし）
    let result: typeof nonOpeningPunchlines = [];
    if (favorites.length > 0 || history.length > 0) {
      result = getRecommendedToday(nonOpeningPunchlines, favorites, history, readWorks, TARGET);
    }

    // レコメンドが不足した場合、日替わりシャッフルから補充
    if (result.length < TARGET) {
      const usedAuthors = new Set(result.map(pl => pl.work.author));
      const usedWorks = new Set(result.map(pl => pl.work.work_id));
      const shuffled = seededShuffle(nonOpeningPunchlines, clientSeed);
      for (const pl of shuffled) {
        if (usedAuthors.has(pl.work.author)) continue;
        if (usedWorks.has(pl.work.work_id)) continue;
        usedAuthors.add(pl.work.author);
        usedWorks.add(pl.work.work_id);
        result.push(pl);
        if (result.length >= TARGET) break;
      }
    }
    return result;
  }, [isLoaded, clientSeed, defaultToday, favorites, history, readWorks, nonOpeningPunchlines]);

  // ヒーローパンチライン
  const hero = todayPunchlines[0];

  // 書きだしのひとふみ（localStorage読込完了後にクライアントseedで再計算）
  const recommendedOpenings = useMemo(() => {
    const TARGET = 8;
    if (!isLoaded) return defaultOpenings; // SSR/ハイドレーション中・データ未読込時はサーバー値

    // レコメンド結果を取得（著者重複なし）
    let result: typeof openings = [];
    if (favorites.length > 0 || history.length > 0) {
      result = getRecommendedOpenings(openings, allPunchlines, favorites, history, readWorks, TARGET);
    }

    // レコメンドが不足した場合、日替わりシャッフルから補充
    if (result.length < TARGET) {
      const usedAuthors = new Set(result.map(pl => pl.work.author));
      const shuffled = seededShuffle(openings, clientSeed + 7);
      for (const pl of shuffled) {
        if (usedAuthors.has(pl.work.author)) continue;
        usedAuthors.add(pl.work.author);
        result.push(pl);
        if (result.length >= TARGET) break;
      }
    }
    return result;
  }, [isLoaded, clientSeed, defaultOpenings, openings, allPunchlines, favorites, history, readWorks]);

  // 5分で読める作品集（日替わりシャッフル、著者重複なし）
  const shuffledShortWorks = useMemo(() => {
    const shuffled = seededShuffle(shortWorks, clientSeed + 41);
    const result: typeof shortWorks = [];
    const usedAuthors = new Set<string>();
    for (const w of shuffled) {
      if (usedAuthors.has(w.author)) continue;
      usedAuthors.add(w.author);
      result.push(w);
    }
    return result;
  }, [shortWorks, clientSeed]);

  // アニメ20分で読める作品集（日替わりシャッフル、著者重複なし）
  const shuffledMediumWorks = useMemo(() => {
    const shuffled = seededShuffle(mediumWorks, clientSeed + 53);
    const result: typeof mediumWorks = [];
    const usedAuthors = new Set<string>();
    for (const w of shuffled) {
      if (usedAuthors.has(w.author)) continue;
      usedAuthors.add(w.author);
      result.push(w);
    }
    return result;
  }, [mediumWorks, clientSeed]);

  // ハッとする・考えたくなる・クライマックスの3棚（毎回ランダム）
  const randomizedShelves = useMemo(() => {
    return shelves.slice(1).map((shelf) => ({
      ...shelf,
      punchlines: uniqueByAuthor(randomShuffle(shelf.punchlines), 8),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelves]);

  // 作品を読む（毎回ランダム、著者重複なし）
  const randomWorks = useMemo(() => {
    const shuffled = randomShuffle(works);
    const result: typeof works = [];
    const usedAuthors = new Set<string>();
    for (const w of shuffled) {
      if (usedAuthors.has(w.author)) continue;
      usedAuthors.add(w.author);
      result.push(w);
      if (result.length >= 12) break;
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [works]);

  // 作者リスト（日替わりシャッフル）
  const shuffledAuthors = useMemo(
    () => seededShuffle(authors, clientSeed + 31),
    [authors, clientSeed],
  );

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between bg-[rgba(19,19,22,0.88)] backdrop-blur-[20px]"
        style={{ padding: "16px 24px" }}
      >
        <div>
          <img
            src="/hitofumi_logo.png"
            alt="ひとふみ"
            style={{ height: 18, width: "auto", display: "block" }}
          />
          <div className="font-gothic text-[8px] tracking-[0.2em] mt-1.5 text-white/30">
            一文から始まる読書体験
          </div>
        </div>
        <div className="flex items-center" style={{ gap: 8 }}>
          <button
            onClick={() => setShowOnboarding(true)}
            className="flex items-center justify-center rounded-xl font-gothic text-[11px] font-semibold border-none cursor-pointer"
            style={{ height: 36, padding: "0 12px", background: "rgba(255,255,255,0.06)", color: "var(--color-muted)" }}
          >
            ひとふみ？
          </button>
          <Link href="/stats" className="flex items-center justify-center rounded-xl" style={{ width: 36, height: 36, background: "rgba(255,255,255,0.06)" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </Link>
        </div>
      </header>

      {/* Hero — 今日のひとふみ（ヒーロー） */}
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
                  className="font-murecho font-bold text-white whitespace-pre-line"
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

      {/* 1. 続きを読む */}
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

      {/* 2. 今日のひとふみ */}
      <div
        className="animate-fade-up"
        style={{ marginBottom: 40, animationDelay: "0.1s" }}
      >
        <div style={{ padding: "0 24px", marginBottom: 16 }}>
          <div className="text-[16px] font-bold font-gothic text-text/90">
            今日のひとふみ
          </div>
          <div className="text-[11px] font-gothic text-white/30" style={{ marginTop: 2 }}>
            日替わりの名言・名文
          </div>
        </div>
        <div
          className="flex overflow-x-auto hide-scrollbar"
          style={{ gap: 14, padding: "0 24px", scrollSnapType: "x mandatory" }}
        >
          {todayPunchlines.slice(1).map((pl) => (
            <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
              <PunchlineCard punchline={pl} work={pl.work} />
            </div>
          ))}
        </div>
      </div>

      {/* 3. 書きだしのひとふみ */}
      {recommendedOpenings.length > 0 && (
        <div
          className="animate-fade-up"
          style={{ marginBottom: 40, animationDelay: "0.18s" }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
              書きだしのひとふみ
            </div>
            <div className="text-[11px] font-gothic text-white/30" style={{ marginTop: 2 }}>
              名作の冒頭から名言を厳選
            </div>
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 14, padding: "0 24px", scrollSnapType: "x mandatory" }}
          >
            {recommendedOpenings.map((pl) => (
              <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                <PunchlineCard punchline={pl} work={pl.work} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. 5分で読める作品集 */}
      {shuffledShortWorks.length > 0 && (
        <div
          className="animate-fade-up"
          style={{ marginBottom: 32, animationDelay: "0.22s" }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
              5分で読める作品集
            </div>
            <div className="text-[11px] font-gothic text-muted mt-1">
              2,500文字以内のサクッと読める名作
            </div>
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 14, padding: "0 24px" }}
          >
            {shuffledShortWorks.map((w) => (
              <Link
                key={w.work_id}
                href={`/work/${w.work_id}`}
                className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97]"
              >
                <BookCover gradient={w.gradient as [string, string]} size="md">
                  <div style={{ padding: "0 12px 12px" }}>
                    <div style={{ marginBottom: 6 }}>
                      <GenreTag genre={w.genre} size="sm" />
                    </div>
                    <div className="font-mincho text-[12px] font-bold leading-[1.45] text-white mb-0.5">
                      {w.title}
                    </div>
                    <div className="text-[10px] text-white/60 font-gothic">
                      {w.author} · {w.reading_time_min}分
                    </div>
                  </div>
                </BookCover>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 5. アニメを見る20分あれば読める作品集 */}
      {shuffledMediumWorks.length > 0 && (
        <div
          className="animate-fade-up"
          style={{ marginBottom: 32, animationDelay: "0.26s" }}
        >
          <div style={{ padding: "0 24px", marginBottom: 16 }}>
            <div className="text-[16px] font-bold font-gothic text-text/90">
              アニメを見る20分あれば読める作品集
            </div>
            <div className="text-[11px] font-gothic text-muted mt-1">
              2,500〜8,000文字の珠玉の短編
            </div>
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 14, padding: "0 24px" }}
          >
            {shuffledMediumWorks.map((w) => (
              <Link
                key={w.work_id}
                href={`/work/${w.work_id}`}
                className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97]"
              >
                <BookCover gradient={w.gradient as [string, string]} size="md">
                  <div style={{ padding: "0 12px 12px" }}>
                    <div style={{ marginBottom: 6 }}>
                      <GenreTag genre={w.genre} size="sm" />
                    </div>
                    <div className="font-mincho text-[12px] font-bold leading-[1.45] text-white mb-0.5">
                      {w.title}
                    </div>
                    <div className="text-[10px] text-white/60 font-gothic">
                      {w.author} · {w.reading_time_min}分
                    </div>
                  </div>
                </BookCover>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 6. ジャンルで探す */}
      <div
        className="animate-fade-up"
        style={{ marginBottom: 32, animationDelay: "0.3s" }}
      >
        <div className="flex items-center justify-between" style={{ padding: "0 24px", marginBottom: 16 }}>
          <div className="text-[16px] font-bold font-gothic text-text/90">ジャンルで探す</div>
          <Link
            href="/genre"
            className="text-[12px] font-gothic no-underline"
            style={{ color: "var(--color-accent)" }}
          >
            すべて見る
          </Link>
        </div>
        <div
          className="flex overflow-x-auto hide-scrollbar"
          style={{ gap: 10, padding: "0 24px" }}
        >
          {([
            { genre: "小説", icon: "📖", color: "#74B9FF" },
            { genre: "童話", icon: "🌙", color: "#FDCB6E" },
            { genre: "エッセイ", icon: "🖋", color: "#55EFC4" },
            { genre: "評論・思想", icon: "💭", color: "#A29BFE" },
            { genre: "詩・短歌・俳句", icon: "🪶", color: "#FD79A8" },
            { genre: "戯曲", icon: "🎭", color: "#FF9F43" },
          ] as const).map((g) => (
            <Link
              key={g.genre}
              href={`/genre/${encodeURIComponent(g.genre)}`}
              className="flex-shrink-0 rounded-2xl no-underline transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97]"
              style={{
                width: 100,
                padding: "16px 14px",
                background: `linear-gradient(160deg, ${g.color}15, ${g.color}08)`,
                border: `1px solid ${g.color}20`,
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 22, marginBottom: 8 }}>{g.icon}</div>
              <div className="font-gothic text-[12px] font-bold" style={{ color: g.color }}>
                {g.genre}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 7. 作者で選ぶ */}
      <LazySection minHeight={200}>
        <div
          className="animate-fade-up"
          style={{ marginBottom: 32, animationDelay: "0.33s" }}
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
                key={group.name}
                href={`/author/${encodeURIComponent(group.name)}`}
                className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97] no-underline"
              >
                <div
                  className="rounded-2xl flex flex-col items-center justify-center"
                  style={{
                    width: 120,
                    height: 130,
                    padding: "14px 12px 12px",
                    background: "var(--color-subtle)",
                    border: "1px solid var(--color-subtle)",
                    gap: 8,
                  }}
                >
                  <AuthorImage src={group.info?.image} name={group.name} size={52} />
                  <div className="font-gothic text-[13px] font-bold text-text/80 text-center truncate w-full">
                    {group.name}
                  </div>
                  <div className="font-gothic text-[10px] text-muted">
                    {group.works.length}作品
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </LazySection>

      {/* 8-10. ハッとする・考えたくなる・クライマックスのひとふみ（毎回ランダム） */}
      <LazySection minHeight={240}>
        {randomizedShelves.map((shelf, si) => (
          <div
            key={shelf.title}
            className="animate-fade-up"
            style={{
              marginBottom: 40,
              animationDelay: `${0.36 + si * 0.06}s`,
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
      </LazySection>

      {/* 11. 作品を読む（毎回ランダム） */}
      <LazySection minHeight={200}>
        <div
          className="animate-fade-up"
          style={{ marginBottom: 40, animationDelay: "0.54s" }}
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
            {randomWorks.map((w) => (
              <Link
                key={w.work_id}
                href={`/work/${w.work_id}`}
                className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97]"
              >
                <BookCover gradient={w.gradient as [string, string]} size="md">
                  <div style={{ padding: "0 12px 12px" }}>
                    <div style={{ marginBottom: 6 }}>
                      <GenreTag genre={w.genre} size="sm" />
                    </div>
                    <div className="font-mincho text-[12px] font-bold leading-[1.45] text-white mb-0.5">
                      {w.title}
                    </div>
                    <div className="text-[10px] text-white/60 font-gothic">
                      {w.author} · {w.reading_time_min}分
                    </div>
                  </div>
                </BookCover>
              </Link>
            ))}
          </div>
        </div>
      </LazySection>

      {/* Footer */}
      <LazySection minHeight={200}>
        <div
          className="text-center flex flex-col items-center"
          style={{ padding: "40px 24px calc(32px + 72px + env(safe-area-inset-bottom, 0px))", borderTop: "1px solid var(--color-subtle)" }}
        >
          <div className="font-mincho text-[13px] text-text/20 leading-[2]" style={{ marginBottom: 16 }}>
            名作ぜんぶタダ　一文からの一踏
          </div>
          <div className="flex items-center justify-center" style={{ gap: 10, marginBottom: 12 }}>
            <button
              onClick={() => setShowFeedback(true)}
              className="font-gothic text-[11px] border-none cursor-pointer rounded-full"
              style={{
                color: "var(--color-muted)",
                padding: "8px 20px",
                background: "var(--color-subtle)",
              }}
            >
              ご意見・不具合報告
            </button>
            <button
              onClick={() => setShowWorkRequest(true)}
              className="font-gothic text-[11px] border-none cursor-pointer rounded-full"
              style={{
                color: "var(--color-muted)",
                padding: "8px 20px",
                background: "var(--color-subtle)",
              }}
            >
              作品追加リクエスト
            </button>
          </div>
          <div className="text-[10px] text-text/15 font-gothic">
            ひとふみ — Powered by 青空文庫
          </div>
        </div>
      </LazySection>

      {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}

      {showWorkRequest && <WorkRequestModal onClose={() => setShowWorkRequest(false)} />}

      {showOnboarding && (
        <Onboarding onComplete={() => setShowOnboarding(false)} />
      )}
    </div>
  );
}
