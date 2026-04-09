"use client";

import { useMemo } from "react";
import { useUserData } from "@/contexts/UserDataContext";
import type { Punchline, WorkMeta } from "@/types/content";
import BackButton from "@/components/BackButton";
import Link from "next/link";

interface Props {
  allPunchlines: (Punchline & { work: WorkMeta })[];
  allWorks: WorkMeta[];
}

export default function HistoryView({ allPunchlines, allWorks }: Props) {
  const { history } = useUserData();

  const plMap = useMemo(() => new Map(allPunchlines.map((p) => [p.id, p])), [allPunchlines]);
  const workMap = useMemo(() => new Map(allWorks.map((w) => [w.work_id, w])), [allWorks]);

  const entries = history
    .map((h) => {
      const pl = plMap.get(h.punchlineId);
      const work = workMap.get(h.workId);
      if (!pl || !work) return null;
      return { ...h, punchline: pl, work };
    })
    .filter(Boolean) as NonNullable<{
      punchlineId: string;
      workId: string;
      timestamp: number;
      punchline: Punchline & { work: WorkMeta };
      work: WorkMeta;
    }>[];

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "たった今";
    if (diffMin < 60) return `${diffMin}分前`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour}時間前`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 7) return `${diffDay}日前`;
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  return (
    <div className="min-h-dvh">
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center justify-between">
          <BackButton href="/" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            閲覧履歴
          </div>
          <div className="w-10" />
        </div>
      </div>

      <div style={{ padding: "20px 20px 80px" }}>
        {entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center" style={{ padding: "80px 20px" }}>
            <div className="text-[40px] mb-4" style={{ opacity: 0.15 }}>📖</div>
            <div className="font-gothic text-[14px] text-white/30 text-center">
              まだ閲覧履歴がありません
            </div>
            <div className="font-gothic text-[12px] text-white/15 text-center" style={{ marginTop: 6 }}>
              ひとふみをタップすると<br />ここに記録されます
            </div>
          </div>
        ) : (
          <div className="flex flex-col" style={{ gap: 8 }}>
            {entries.map((entry) => (
              <Link
                key={`${entry.punchlineId}-${entry.timestamp}`}
                href={`/punchline/${entry.punchlineId}`}
                className="flex items-start rounded-xl no-underline transition-transform duration-200 active:scale-[0.98]"
                style={{
                  padding: "14px 16px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.04)",
                  gap: 12,
                }}
              >
                <div
                  className="rounded-lg shrink-0"
                  style={{
                    width: 6,
                    height: 40,
                    marginTop: 2,
                    background: `linear-gradient(to bottom, ${entry.punchline.gradient[0]}, ${entry.punchline.gradient[1]})`,
                  }}
                />
                <div className="flex-1 min-w-0">
                  <div
                    className="font-mincho text-[13px] text-white/70 leading-[1.6]"
                    style={{
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical" as const,
                      overflow: "hidden",
                    }}
                  >
                    {entry.punchline.text}
                  </div>
                  <div className="font-gothic text-[10px] text-white/25" style={{ marginTop: 4 }}>
                    {entry.work.author}「{entry.work.title}」
                  </div>
                </div>
                <div className="font-gothic text-[10px] text-white/15 shrink-0 whitespace-nowrap">
                  {formatTime(entry.timestamp)}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
