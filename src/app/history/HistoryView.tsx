"use client";

import { useMemo } from "react";
import { useUserData } from "@/contexts/UserDataContext";
import { useFeed } from "@/lib/useFeed";
import SiteHeader from "@/components/SiteHeader";
import Phrases from "@/components/Phrases";
import FeedStatus from "@/components/FeedStatus";
import Link from "next/link";

export default function HistoryView() {
  const { isLoaded, history } = useUserData();
  const { feed, failed, retry } = useFeed(isLoaded && history.length > 0);

  const entries = useMemo(() => {
    if (!feed) return [];
    const byId = new Map(feed.map((item) => [item.punchline.id, item]));
    return history.flatMap(({ punchlineId, timestamp }) => {
      const item = byId.get(punchlineId);
      return item ? [{ ...item, timestamp }] : [];
    });
  }, [feed, history]);
  const loading = history.length > 0 && !feed;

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
        {!isLoaded ? null : loading ? (
          <FeedStatus failed={failed} onRetry={retry} />
        ) : entries.length === 0 ? (
          <div className="max-w-[640px] border-t border-line pt-10 lg:pt-14">
            <p className="text-[20px] font-bold leading-[1.6] lg:text-[24px]">まだ一文をひらいていません</p>
            <p className="mt-2 text-[14px] leading-[1.9] text-mute">ひらいた一文が、新しい順にここに残ります。</p>
            <Link href="/" className="btn btn-solid mt-7">
              今日の一文を見る
            </Link>
            <p className="mt-6 text-[13px] text-mute">
              <Link href="/stats/transfer" className="underline decoration-line underline-offset-4 hover:decoration-ink">
                ほかのブラウザや端末の記録を移す
              </Link>
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
            {entries.map((entry) => (
              <li key={`${entry.punchline.id}-${entry.timestamp}`}>
                <Link
                  href={`/punchline/${entry.punchline.id}`}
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
