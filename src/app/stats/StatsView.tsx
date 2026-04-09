"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";
import type { Punchline, WorkMeta } from "@/types/content";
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

interface Props {
  allPunchlines: (Punchline & { work: WorkMeta })[];
  allWorks: WorkMeta[];
}

export default function StatsView({ allPunchlines, allWorks }: Props) {
  const { favorites, history, readWorks, readingProgress, bookmarks } =
    useUserData();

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

    for (const favId of favorites) {
      const pl = allPunchlines.find((p) => p.id === favId);
      if (!pl) continue;
      // Emotion
      if (pl.emotion) {
        emotionMap.set(pl.emotion, (emotionMap.get(pl.emotion) ?? 0) + 1);
      }
      // Author
      if (pl.work?.author) {
        authorMap.set(
          pl.work.author,
          (authorMap.get(pl.work.author) ?? 0) + 1,
        );
      }
    }

    const topEmotions = [...emotionMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topAuthors = [...authorMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return { topEmotions, topAuthors };
  }, [favorites, allPunchlines]);

  // ----- Work Progress -----
  const workProgressList = useMemo(() => {
    return readWorks
      .map((wId) => {
        const work = allWorks.find((w) => w.work_id === wId);
        if (!work) return null;
        const prog = readingProgress.find((p) => p.workId === wId);
        const ratio = prog ? getCompletionRatio(prog) : 0;
        return { work, ratio };
      })
      .filter(Boolean) as { work: (typeof allWorks)[number]; ratio: number }[];
  }, [readWorks, readingProgress, allWorks]);

  return (
    <div className="animate-fade-up" style={{ minHeight: "100dvh" }}>
      {/* Header */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between bg-[rgba(19,19,22,0.88)] backdrop-blur-[20px]"
        style={{ padding: "16px 24px" }}
      >
        <Link
          href="/"
          className="flex items-center no-underline"
          style={{ gap: 8 }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span className="font-gothic text-sm text-white/50">ホーム</span>
        </Link>
        <div className="font-gothic text-sm font-bold text-white/90">
          読書統計
        </div>
        <div style={{ width: 60 }} />
      </header>

      <div style={{ padding: "8px 24px 60px" }}>
        {/* ── 読書サマリー ── */}
        <section style={{ marginBottom: 32 }}>
          <h2
            className="font-mincho text-base font-bold text-white/90"
            style={{ marginBottom: 16 }}
          >
            読書サマリー
          </h2>
          <div
            className="grid"
            style={{
              gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
              gap: 10,
            }}
          >
            <StatCard label="読み始めた作品" value={totalStarted} />
            <StatCard label="読了した作品" value={totalCompleted} />
            <StatCard
              label="読んだひとふみ"
              value={uniquePunchlinesViewed}
            />
            <StatCard label="お気に入り" value={totalFavorites} />
            <StatCard label="ブックマーク" value={totalBookmarks} />
          </div>
        </section>

        {/* ── 読書グラフ (7日間) ── */}
        <section style={{ marginBottom: 32 }}>
          <h2
            className="font-mincho text-base font-bold text-white/90"
            style={{ marginBottom: 16 }}
          >
            読書グラフ
          </h2>
          <div
            className="rounded-2xl"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.07)",
              padding: "20px 16px 12px",
            }}
          >
            <div className="font-gothic text-xs text-white/40" style={{ marginBottom: 12 }}>
              直近7日間の閲覧数
            </div>
            <div
              className="flex items-end justify-between"
              style={{ height: 120, gap: 6 }}
            >
              {dayData.map((d) => (
                <div
                  key={d.date}
                  className="flex flex-col items-center flex-1"
                  style={{ gap: 6 }}
                >
                  <div
                    className="font-gothic text-[10px] text-white/50"
                    style={{ minHeight: 16 }}
                  >
                    {d.count > 0 ? d.count : ""}
                  </div>
                  <div
                    className="w-full rounded-t-md"
                    style={{
                      height: `${Math.max(4, (d.count / maxCount) * 80)}px`,
                      background:
                        d.count > 0
                          ? "var(--color-accent)"
                          : "rgba(255,255,255,0.08)",
                      transition: "height 0.3s ease",
                    }}
                  />
                  <div className="font-gothic text-[10px] text-white/30">
                    {dayLabel(d.date)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── お気に入りの傾向 ── */}
        <section style={{ marginBottom: 32 }}>
          <h2
            className="font-mincho text-base font-bold text-white/90"
            style={{ marginBottom: 16 }}
          >
            お気に入りの傾向
          </h2>

          {topEmotions.length === 0 && topAuthors.length === 0 ? (
            <div
              className="rounded-2xl font-gothic text-sm text-white/30 text-center"
              style={{
                padding: "32px 16px",
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              お気に入りを追加すると傾向が表示されます
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {/* Emotions */}
              {topEmotions.length > 0 && (
                <div
                  className="rounded-2xl"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    padding: 16,
                  }}
                >
                  <div
                    className="font-gothic text-xs text-white/40"
                    style={{ marginBottom: 12 }}
                  >
                    好きな感情タグ
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    {topEmotions.map(([emotion, count]) => {
                      const maxE = topEmotions[0][1];
                      return (
                        <div key={emotion}>
                          <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                            <span className="font-gothic text-xs text-white/70">
                              {emotion}
                            </span>
                            <span className="font-gothic text-[10px] text-white/40">
                              {count}
                            </span>
                          </div>
                          <div
                            className="rounded-full overflow-hidden"
                            style={{
                              height: 4,
                              background: "rgba(255,255,255,0.08)",
                            }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${(count / maxE) * 100}%`,
                                background: "var(--color-accent)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Authors */}
              {topAuthors.length > 0 && (
                <div
                  className="rounded-2xl"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    padding: 16,
                  }}
                >
                  <div
                    className="font-gothic text-xs text-white/40"
                    style={{ marginBottom: 12 }}
                  >
                    好きな作者
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    {topAuthors.map(([author, count]) => {
                      const maxA = topAuthors[0][1];
                      return (
                        <div key={author}>
                          <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                            <span className="font-gothic text-xs text-white/70">
                              {author}
                            </span>
                            <span className="font-gothic text-[10px] text-white/40">
                              {count}
                            </span>
                          </div>
                          <div
                            className="rounded-full overflow-hidden"
                            style={{
                              height: 4,
                              background: "rgba(255,255,255,0.08)",
                            }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${(count / maxA) * 100}%`,
                                background: "var(--color-accent-green)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* ── 作品の進捗 ── */}
        <section>
          <h2
            className="font-mincho text-base font-bold text-white/90"
            style={{ marginBottom: 16 }}
          >
            作品の進捗
          </h2>

          {workProgressList.length === 0 ? (
            <div
              className="rounded-2xl font-gothic text-sm text-white/30 text-center"
              style={{
                padding: "32px 16px",
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              作品を読み始めると進捗が表示されます
            </div>
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              {workProgressList.map(({ work, ratio }) => {
                const pct = Math.round(ratio * 100);
                const isComplete = pct >= 95;
                return (
                  <Link
                    key={work.work_id}
                    href={`/work/${work.work_id}/read`}
                    className="rounded-2xl no-underline transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99]"
                    style={{
                      display: "block",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.07)",
                      padding: 16,
                    }}
                  >
                    <div
                      className="flex items-center justify-between"
                      style={{ marginBottom: 4 }}
                    >
                      <div>
                        <div className="font-mincho text-sm font-bold text-white/85">
                          {work.title}
                        </div>
                        <div className="font-gothic text-[11px] text-white/40">
                          {work.author}
                        </div>
                      </div>
                      <div
                        className="font-gothic text-xs font-semibold"
                        style={{
                          color: isComplete
                            ? "var(--color-accent-green)"
                            : "var(--color-accent)",
                        }}
                      >
                        {isComplete ? "読了" : `${pct}%`}
                      </div>
                    </div>
                    <div
                      className="rounded-full overflow-hidden"
                      style={{
                        height: 4,
                        background: "rgba(255,255,255,0.08)",
                      }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(pct, 100)}%`,
                          background: isComplete
                            ? "var(--color-accent-green)"
                            : "var(--color-accent)",
                          transition: "width 0.3s ease",
                        }}
                      />
                    </div>
                  </Link>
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

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div
      className="rounded-2xl"
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.07)",
        padding: "16px 14px",
      }}
    >
      <div
        className="font-gothic text-2xl font-bold"
        style={{ color: "var(--color-accent)", marginBottom: 4 }}
      >
        {value}
      </div>
      <div className="font-gothic text-[11px] text-white/40">{label}</div>
    </div>
  );
}
