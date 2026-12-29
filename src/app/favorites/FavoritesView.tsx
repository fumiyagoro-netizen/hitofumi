"use client";

import { useMemo } from "react";
import { useUserData } from "@/contexts/UserDataContext";
import type { FeedItem } from "@/types/content";
import { useFeed } from "@/lib/useFeed";
import SiteHeader from "@/components/SiteHeader";
import SentenceItem from "@/components/SentenceItem";
import FeedStatus from "@/components/FeedStatus";
import Link from "next/link";

export default function FavoritesView() {
  const { isLoaded, favorites } = useUserData();
  const { feed, failed, retry } = useFeed(isLoaded && favorites.length > 0);

  const items = useMemo(() => {
    if (!feed) return [];
    const byId = new Map(feed.map((item) => [item.punchline.id, item]));
    return favorites.map((id) => byId.get(id)).filter((item): item is FeedItem => item !== undefined);
  }, [feed, favorites]);
  const loading = favorites.length > 0 && !feed;

  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pb-6 pt-6 lg:pb-10 lg:pt-14">
        <h1 className="text-[32px] font-black leading-[1.3] tracking-[0.02em] lg:text-[48px]">お気に入り</h1>
        {isLoaded && items.length > 0 && (
          <p className="mt-2 text-[13px] text-mute">
            <span className="num text-ink">{items.length}</span>の一文
          </p>
        )}
      </div>

      <div className="wrap">
        {!isLoaded ? null : loading ? (
          <FeedStatus failed={failed} onRetry={retry} />
        ) : items.length === 0 ? (
          <div className="max-w-[640px] border-t border-line pt-10 lg:pt-14">
            <p className="text-[20px] font-bold leading-[1.6] lg:text-[24px]">お気に入りの一文はまだありません</p>
            <p className="mt-2 text-[14px] leading-[1.9] text-mute">
              一文のページでハートを押すと、ここに集まります。
            </p>
            <Link href="/" className="btn btn-solid mt-7">
              一文を見に行く
            </Link>
            <p className="mt-6 text-[13px] text-mute">
              <Link href="/stats/transfer" className="underline decoration-line underline-offset-4 hover:decoration-ink">
                ほかのブラウザや端末の記録を移す
              </Link>
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
            {items.map(({ punchline, work }) => (
              <SentenceItem key={punchline.id} punchline={punchline} work={work} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
