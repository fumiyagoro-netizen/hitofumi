"use client";

import { useMemo } from "react";
import { useUserData } from "@/contexts/UserDataContext";
import type { WorkBrief } from "@/types/content";
import SiteHeader from "@/components/SiteHeader";
import WorkRow from "@/components/WorkRow";
import Icon from "@/components/Icon";
import { useToast } from "@/components/Toast";
import Link from "next/link";

interface Props {
  allWorks: WorkBrief[];
}

export default function BookshelfView({ allWorks }: Props) {
  const { isLoaded, bookshelf, toggleBookshelf, getWorkProgress } = useUserData();
  const toast = useToast();

  const workMap = useMemo(() => new Map(allWorks.map((w) => [w.work_id, w])), [allWorks]);

  const works = bookshelf
    .map((id) => workMap.get(id))
    .filter(Boolean) as WorkBrief[];

  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pb-6 pt-6 lg:pb-10 lg:pt-14">
        <h1 className="text-[32px] font-black leading-[1.3] tracking-[0.02em] lg:text-[48px]">本棚</h1>
        {isLoaded && works.length > 0 && (
          <p className="mt-2 text-[13px] text-mute">
            <span className="num text-ink">{works.length}</span>冊
          </p>
        )}
      </div>

      <div className="wrap">
        {!isLoaded ? null : works.length === 0 ? (
          <div className="max-w-[640px] border-t border-line pt-10 lg:pt-14">
            <p className="text-[20px] font-bold leading-[1.6] lg:text-[24px]">本棚はまだ空です</p>
            <p className="mt-2 text-[14px] leading-[1.9] text-mute">
              作品ページの「本棚に入れる」を押すと、読みたい作品がここに並びます。
            </p>
            <Link href="/works" className="btn btn-solid mt-7">
              作品をさがす
            </Link>
            <p className="mt-6 text-[13px] text-mute">
              <Link href="/stats/transfer" className="underline decoration-line underline-offset-4 hover:decoration-ink">
                ほかのブラウザや端末の記録を移す
              </Link>
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
            {works.map((work) => {
              const progress = getWorkProgress(work.work_id);
              const ratio = progress
                ? progress.scrollRatio ??
                  (progress.direction === "vertical" && progress.totalPages > 1 ? progress.page / (progress.totalPages - 1) : 0)
                : 0;

              return (
                <li key={work.work_id} className="relative [&>a]:pr-12">
                  <WorkRow work={work} note={work.genre} progress={ratio > 0 ? ratio : undefined} />
                  <button
                    type="button"
                    onClick={() => {
                      toggleBookshelf(work.work_id);
                      toast.show("本棚から外しました");
                    }}
                    className="icon-btn absolute right-0 top-1/2 -translate-y-1/2 text-mute"
                    aria-label={`『${work.title}』を本棚から外す`}
                    title="本棚から外す"
                  >
                    <Icon name="close" size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
