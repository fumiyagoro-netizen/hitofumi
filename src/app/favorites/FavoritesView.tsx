"use client";

import { useMemo } from "react";
import { useUserData } from "@/contexts/UserDataContext";
import type { Punchline, WorkMeta } from "@/types/content";
import SiteHeader from "@/components/SiteHeader";
import SentenceItem from "@/components/SentenceItem";
import Link from "next/link";

interface Props {
  allPunchlines: (Punchline & { work: WorkMeta })[];
}

export default function FavoritesView({ allPunchlines }: Props) {
  const { isLoaded, favorites } = useUserData();

  const plMap = useMemo(() => new Map(allPunchlines.map((p) => [p.id, p])), [allPunchlines]);

  const items = favorites
    .map((id) => plMap.get(id))
    .filter(Boolean) as (Punchline & { work: WorkMeta })[];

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
        {!isLoaded ? null : items.length === 0 ? (
          <div className="max-w-[640px] border-t border-line pt-10 lg:pt-14">
            <p className="text-[20px] font-bold leading-[1.6] lg:text-[24px]">お気に入りの一文はまだありません</p>
            <p className="mt-2 text-[14px] leading-[1.9] text-mute">
              一文のページでハートを押すと、ここに集まります。
            </p>
            <Link href="/" className="btn btn-solid mt-7">
              一文を見に行く
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 lg:gap-x-16">
            {items.map((pl) => (
              <SentenceItem key={pl.id} punchline={pl} work={pl.work} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
