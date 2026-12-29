"use client";

import type { WorkBrief } from "@/types/content";
import SiteHeader from "@/components/SiteHeader";
import Breadcrumbs from "@/components/Breadcrumbs";
import { WorkListRow } from "@/app/works/WorksListView";

interface Props {
  genre: string;
  works: WorkBrief[];
  color: string;
}

export default function GenreDetailView({ genre, works }: Props) {
  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pt-2 lg:pt-6">
        <Breadcrumbs items={[{ label: "ホーム", href: "/" }, { label: "ジャンル", href: "/genre" }, { label: genre }]} />
      </div>

      <div className="wrap pt-6 lg:pt-10">
        <h1 className="text-[28px] font-black leading-[1.3] tracking-[0.02em] lg:text-[40px]">{genre}</h1>
        <p className="mt-2 text-[13px] text-mute">
          <span className="num text-ink">{works.length}</span>作品
        </p>
      </div>

      <div className="wrap mt-8 lg:mt-12">
        {works.length > 0 ? (
          <div className="grid grid-cols-1 border-b border-line lg:grid-cols-2 lg:gap-x-16">
            {works.map((w) => (
              <WorkListRow key={w.work_id} work={w} />
            ))}
          </div>
        ) : (
          <p className="border-t border-line py-16 text-[15px] font-bold">このジャンルの作品はまだありません</p>
        )}
      </div>
    </div>
  );
}
