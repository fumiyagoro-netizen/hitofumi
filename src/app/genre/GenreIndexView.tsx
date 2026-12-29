"use client";

import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";

interface GenreItem {
  genre: string;
  count: number;
  color: string;
}

const genreDescriptions: Record<string, string> = {
  "小説": "人間の営みを描く物語の世界",
  "童話": "子どもから大人まで心に響く物語",
  "エッセイ": "作家の眼差しで日常を見つめ直す",
  "評論・思想": "知の巨人たちが問いかける真理",
  "詩・短歌・俳句": "言葉の韻律が紡ぐ美しき一瞬",
  "戯曲": "舞台の上で息づく人間ドラマ",
};

interface Props {
  genres: GenreItem[];
}

export default function GenreIndexView({ genres }: Props) {
  const total = genres.reduce((sum, g) => sum + g.count, 0);

  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pt-6 lg:pt-12">
        <h1 className="text-[28px] font-black leading-[1.3] tracking-[0.02em] lg:text-[40px]">ジャンルで探す</h1>
        <p className="mt-2 text-[13px] text-mute">
          <span className="num text-ink">{genres.length}</span>のジャンル、
          <span className="num text-ink">{total}</span>作品
        </p>
      </div>

      <div className="wrap mt-8 lg:mt-12">
        <ul className="grid grid-cols-1 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
          {genres.map((g) => (
            <li key={g.genre} className="border-b border-line sm:odd:pr-6 lg:pr-8">
              <Link
                href={`/genre/${encodeURIComponent(g.genre)}`}
                className="press group flex h-full items-start justify-between gap-4 py-6 no-underline lg:py-9"
              >
                <span className="min-w-0">
                  <span className="block text-[22px] font-black leading-[1.35] decoration-2 underline-offset-[6px] group-hover:underline lg:text-[28px]">
                    {g.genre}
                  </span>
                  <span className="mt-2 block text-[13px] leading-[1.7] text-mute">{genreDescriptions[g.genre] || ""}</span>
                </span>
                <span className="shrink-0 pt-1 text-[12px] text-mute">
                  <span className="num mr-0.5 text-[22px] font-medium text-ink">{g.count}</span>作品
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
