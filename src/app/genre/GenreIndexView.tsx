"use client";

import BackButton from "@/components/BackButton";
import Link from "next/link";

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

const genreIcons: Record<string, string> = {
  "小説": "📖",
  "童話": "🌙",
  "エッセイ": "🖋",
  "評論・思想": "💭",
  "詩・短歌・俳句": "🪶",
  "戯曲": "🎭",
};

interface Props {
  genres: GenreItem[];
}

export default function GenreIndexView({ genres }: Props) {
  return (
    <div className="min-h-dvh" style={{ paddingBottom: 80 }}>
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center justify-between">
          <BackButton href="/" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            ジャンルで探す
          </div>
          <div className="w-10" />
        </div>
      </div>

      <div style={{ padding: "24px 20px" }}>
        <div className="grid grid-cols-2" style={{ gap: 12 }}>
          {genres.map((g) => (
            <Link
              key={g.genre}
              href={`/genre/${encodeURIComponent(g.genre)}`}
              className="no-underline rounded-2xl transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97]"
              style={{
                background: `linear-gradient(160deg, ${g.color}18, ${g.color}08)`,
                border: `1px solid ${g.color}25`,
                padding: "24px 20px",
              }}
            >
              <div style={{ fontSize: 28, marginBottom: 12 }}>
                {genreIcons[g.genre] || "📚"}
              </div>
              <div className="font-gothic text-[16px] font-bold" style={{ color: g.color, marginBottom: 4 }}>
                {g.genre}
              </div>
              <div className="font-gothic text-[11px] text-white/30" style={{ marginBottom: 10, lineHeight: 1.5 }}>
                {genreDescriptions[g.genre] || ""}
              </div>
              <div className="font-gothic text-[12px] text-white/20">
                {g.count}作品
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
