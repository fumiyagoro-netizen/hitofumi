"use client";

import { useMemo } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import WorkRow from "@/components/WorkRow";
import { useUserData } from "@/contexts/UserDataContext";
import FeedStatus from "@/components/FeedStatus";
import { useFeed } from "@/lib/useFeed";
import type { FeedItem } from "@/types/content";
import type { ReadingProgress } from "@/lib/storage";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Get completion ratio for a work from its reading progress */
function getCompletionRatio(prog: ReadingProgress): number {
  if (prog.scrollRatio != null && prog.scrollRatio > 0) return prog.scrollRatio;
  if (prog.direction === "vertical" && prog.totalPages > 1) {
    return prog.page / (prog.totalPages - 1);
  }
  return 0;
}

/** Group history entries by calendar day (YYYY-MM-DD in local time) */
function groupByDay(entries: { timestamp: number }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of entries) {
    const d = new Date(e.timestamp);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

/** Build an array of the last N days as YYYY-MM-DD strings */
function lastNDays(n: number): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    result.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
    );
  }
  return result;
}

/** Short weekday label in Japanese */
function dayLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return ["日", "月", "火", "水", "木", "金", "土"][d.getDay()];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function StatsView() {
  const { isLoaded, favorites, history, readWorks, readingProgress, bookmarks } =
    useUserData();

  // 作品名や作者は、記録のある人にだけ読み込む
  const { feed, failed, retry } = useFeed(isLoaded && (favorites.length > 0 || readWorks.length > 0));

  // ----- Reading Summary -----
  const totalStarted = readWorks.length;
  const totalCompleted = useMemo(
    () => readingProgress.filter((p) => getCompletionRatio(p) >= 0.95).length,
    [readingProgress],
  );
  const uniquePunchlinesViewed = useMemo(
    () => new Set(history.map((h) => h.punchlineId)).size,
    [history],
  );
  const totalFavorites = favorites.length;
  const totalBookmarks = bookmarks.length;

  // ----- 7-day Activity -----
  const days = useMemo(() => lastNDays(7), []);
  const dayMap = useMemo(() => groupByDay(history), [history]);
  const dayData = useMemo(
    () => days.map((d) => ({ date: d, count: dayMap.get(d) ?? 0 })),
    [days, dayMap],
  );
  const maxCount = useMemo(
    () => Math.max(1, ...dayData.map((d) => d.count)),
    [dayData],
  );

  // ----- Favorite Trends -----
  const { topEmotions, topAuthors } = useMemo(() => {
    const emotionMap = new Map<string, number>();
    const authorMap = new Map<string, number>();

    const favoriteIds = new Set(favorites);
    for (const { punchline, work } of feed ?? []) {
      if (!favoriteIds.has(punchline.id)) continue;
      // 書きだしの一文には感情が付いていない（「冒頭」とだけ入っている）
      if (punchline.emotion && !punchline.id.endsWith("-opening")) emotionMap.set(punchline.emotion, (emotionMap.get(punchline.emotion) ?? 0) + 1);
      authorMap.set(work.author, (authorMap.get(work.author) ?? 0) + 1);
    }

    const topEmotions = [...emotionMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topAuthors = [...authorMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return { topEmotions, topAuthors };
  }, [favorites, feed]);

  // ----- Work Progress -----
  const workProgressList = useMemo(() => {
    const works = new Map((feed ?? []).map(({ work }) => [work.work_id, work]));
    return readWorks.flatMap((workId): { work: FeedItem["work"]; ratio: number }[] => {
      const work = works.get(workId);
      if (!work) return [];
      const prog = readingProgress.find((p) => p.workId === workId);
      return [{ work, ratio: prog ? getCompletionRatio(prog) : 0 }];
    });
  }, [readWorks, readingProgress, feed]);

  const today = days[days.length - 1];

  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pb-10 pt-6 lg:pb-14 lg:pt-14">
        <h1 className="text-[32px] font-black leading-[1.3] tracking-[0.02em] lg:text-[48px]">読書の記録</h1>
        <p className="mt-2 text-[13px] text-mute">この端末に残っている記録から数えています</p>
        <Link href="/stats/transfer" className="btn btn-quiet btn-sm mt-5">
          記録を移す
        </Link>
      </div>

      <div className="wrap">
        {/* ── 読書サマリー ── */}
        <section className="pb-16 lg:pb-24">
          <h2 className="sr-only">読書サマリー</h2>
          <dl className="grid grid-cols-2 border-t border-ink sm:grid-cols-3 lg:grid-cols-5">
            <StatCell label="読み始めた作品" value={totalStarted} unit="作品" ready={isLoaded} />
            <StatCell label="読了した作品" value={totalCompleted} unit="作品" ready={isLoaded} />
            <StatCell label="ひらいた一文" value={uniquePunchlinesViewed} unit="文" ready={isLoaded} />
            <StatCell label="お気に入り" value={totalFavorites} unit="文" ready={isLoaded} />
            <StatCell label="貼った付箋" value={totalBookmarks} unit="件" ready={isLoaded} />
          </dl>
        </section>

        {/* ── 読書グラフ (7日間) ── */}
        <section className="pb-16 lg:pb-24">
          <h2 className="text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:text-[26px]">読書グラフ</h2>
          <p className="mt-1.5 text-[13px] text-mute">直近7日間にひらいた一文の数</p>
          <div className="mt-6 flex h-[180px] max-w-[720px] items-end gap-2 border-b border-ink pb-0 sm:gap-4 lg:mt-8 lg:h-[220px]">
            {dayData.map((d) => {
              const pct = (d.count / maxCount) * 100;
              return (
                <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className={`num text-[13px] ${d.count > 0 ? "text-ink" : "text-mute"}`}>
                    {isLoaded && d.count > 0 ? d.count : ""}
                  </span>
                  <div
                    className={`w-full max-w-[48px] rounded-t-[4px] transition-[height] duration-300 ${
                      d.count > 0 ? "bg-ink" : "bg-line"
                    }`}
                    style={{ height: d.count > 0 ? `${Math.max(4, pct * 0.8)}%` : "3px" }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex max-w-[720px] gap-2 pt-2 sm:gap-4">
            {dayData.map((d) => (
              <span
                key={d.date}
                className={`flex-1 text-center text-[12px] ${d.date === today ? "font-bold text-ink" : "text-mute"}`}
              >
                {/* 曜日はサーバーと端末で時差がずれるので、端末の記録を読んでから出す */}
                {isLoaded ? (d.date === today ? "今日" : dayLabel(d.date)) : "\u00a0"}
              </span>
            ))}
          </div>
        </section>

        {/* ── お気に入りの傾向 ── */}
        <section className="pb-16 lg:pb-24">
          <h2 className="text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:text-[26px]">お気に入りの傾向</h2>

          {!isLoaded ? null : favorites.length > 0 && !feed ? (
            <div className="mt-6">
              <FeedStatus failed={failed} onRetry={retry} />
            </div>
          ) : topEmotions.length === 0 && topAuthors.length === 0 ? (
            <div className="mt-6 max-w-[640px] border-t border-line pt-8">
              <p className="text-[15px] leading-[1.9] text-mute">お気に入りを追加すると傾向が表示されます。</p>
              <Link href="/" className="btn btn-line btn-sm mt-5">
                一文を見に行く
              </Link>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-12 lg:mt-8 lg:grid-cols-2 lg:gap-16">
              {topEmotions.length > 0 && (
                <RankList title="好きな感情タグ" rows={topEmotions} hrefFor={(e) => `/search?q=${encodeURIComponent(e)}`} />
              )}
              {topAuthors.length > 0 && (
                <RankList title="好きな作者" rows={topAuthors} hrefFor={(a) => `/author/${encodeURIComponent(a)}`} />
              )}
            </div>
          )}
        </section>

        {/* ── 作品の進捗 ── */}
        <section>
          <h2 className="mb-4 text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:mb-6 lg:text-[26px]">作品の進捗</h2>

          {!isLoaded ? null : readWorks.length > 0 && !feed ? (
            <FeedStatus failed={failed} onRetry={retry} />
          ) : workProgressList.length === 0 ? (
            <div className="max-w-[640px] border-t border-line pt-8">
              <p className="text-[15px] leading-[1.9] text-mute">作品を読み始めると進捗が表示されます。</p>
              <Link href="/works" className="btn btn-line btn-sm mt-5">
                作品をさがす
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
              {workProgressList.map(({ work, ratio }) => {
                const isComplete = Math.round(ratio * 100) >= 95;
                return (
                  <WorkRow
                    key={work.work_id}
                    work={work}
                    href={`/work/${work.work_id}/read`}
                    progress={ratio}
                    note={isComplete ? "読了" : undefined}
                  />
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StatCell({ label, value, unit, ready }: { label: string; value: number; unit: string; ready: boolean }) {
  return (
    <div className="border-b border-line pb-5 pt-3">
      <dt className="text-[12px] text-mute">{label}</dt>
      <dd className="mt-1.5 text-[12px]">
        <span className="num mr-0.5 text-[32px] font-medium leading-none lg:text-[40px]">{ready ? value : "–"}</span>
        {unit}
      </dd>
    </div>
  );
}

function RankList({
  title,
  rows,
  hrefFor,
}: {
  title: string;
  rows: [string, number][];
  hrefFor: (key: string) => string;
}) {
  const max = rows[0]?.[1] ?? 1;
  return (
    <div>
      <h3 className="mb-2 text-[15px] font-black">{title}</h3>
      <ol>
        {rows.map(([key, count]) => (
          <li key={key} className="border-t border-line">
            <Link href={hrefFor(key)} className="press group block py-3.5 no-underline">
              <div className="flex items-baseline justify-between gap-4">
                <span className="truncate text-[15px] font-bold underline-offset-4 group-hover:underline">{key}</span>
                <span className="num shrink-0 text-[15px]">{count}</span>
              </div>
              <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-ink" style={{ width: `${(count / max) * 100}%` }} />
              </div>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
