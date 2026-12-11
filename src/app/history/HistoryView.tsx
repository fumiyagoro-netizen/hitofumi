"use client";

import { useMemo } from "react";
import { useUserData } from "@/contexts/UserDataContext";
import type { Punchline, WorkMeta } from "@/types/content";
import SiteHeader from "@/components/SiteHeader";
import Phrases from "@/components/Phrases";
import Link from "next/link";

interface Props {
  allPunchlines: (Punchline & { work: WorkMeta })[];
  allWorks: WorkMeta[];
}

export default function HistoryView({ allPunchlines, allWorks }: Props) {
  const { isLoaded, history } = useUserData();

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
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pb-6 pt-6 lg:pb-10 lg:pt-14">
        <h1 className="text-[32px] font-black leading-[1.3] tracking-[0.02em] lg:text-[48px]">履歴</h1>
        {isLoaded && entries.length > 0 && <p className="mt-2 text-[13px] text-mute">ひらいた一文を新しい順に</p>}
      </div>

      <div className="wrap">
        {!isLoaded ? null : entries.length === 0 ? (
          <div className="max-w-[640px] border-t border-line pt-10 lg:pt-14">
            <p className="text-[20px] font-bold leading-[1.6] lg:text-[24px]">まだ一文をひらいていません</p>
            <p className="mt-2 text-[14px] leading-[1.9] text-mute">ひらいた一文が、新しい順にここに残ります。</p>
            <Link href="/" className="btn btn-solid mt-7">
              今日の一文を見る
            </Link>
          </div>
        ) : (
          <ul className="grid lg:grid-cols-2 lg:gap-x-16">
            {entries.map((entry) => (
              <li key={`${entry.punchlineId}-${entry.timestamp}`}>
                <Link
                  href={`/punchline/${entry.punchlineId}`}
                  className="sentence-link block border-t border-line py-5 no-underline lg:py-6"
                >
                  <p className="sentence line-clamp-2 whitespace-pre-line text-[17px] font-bold leading-[1.75] [word-break:keep-all] [overflow-wrap:anywhere] lg:text-[19px]">
                    <span className="sentence-text">
                      <Phrases text={entry.punchline.text} />
                    </span>
                  </p>
                  <p className="mt-2.5 flex items-baseline justify-between gap-4 text-[13px] leading-[1.6] text-mute">
                    <span className="min-w-0 truncate">
                      {entry.work.author}
                      <span className="font-mincho">『{entry.work.title}』</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[12px]">{formatTime(entry.timestamp)}</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
