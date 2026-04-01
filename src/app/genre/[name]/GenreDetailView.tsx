"use client";

import type { WorkMeta } from "@/types/content";
import BackButton from "@/components/BackButton";
import BookCover from "@/components/BookCover";
import Link from "next/link";

interface Props {
  genre: string;
  works: WorkMeta[];
  color: string;
}

export default function GenreDetailView({ genre, works, color }: Props) {
  return (
    <div className="min-h-dvh" style={{ paddingBottom: 80 }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center justify-between">
          <BackButton href="/genre" />
          <div className="font-gothic text-[11px] truncate flex-1 text-center" style={{ padding: "0 12px", color: `${color}88` }}>
            {genre}
          </div>
          <div className="w-10" />
        </div>
      </div>

      {/* Genre hero */}
      <div
        className="animate-fade-up"
        style={{
          padding: "28px 24px 20px",
          background: `linear-gradient(180deg, ${color}12, transparent)`,
        }}
      >
        <div className="font-gothic text-[24px] font-bold" style={{ color, marginBottom: 4 }}>
          {genre}
        </div>
        <div className="font-gothic text-[13px] text-white/35">
          {works.length}作品
        </div>
      </div>

      {/* Works list */}
      <div style={{ padding: "0 20px" }}>
        <div className="flex flex-col" style={{ gap: 10 }}>
          {works.map((w) => (
            <Link
              key={w.work_id}
              href={`/work/${w.work_id}`}
              className="flex items-start rounded-xl no-underline transition-transform duration-200 active:scale-[0.98]"
              style={{
                padding: "14px 16px",
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.04)",
                gap: 14,
              }}
            >
              <BookCover gradient={w.gradient as [string, string]} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="font-mincho text-[14px] text-white/80 truncate">
                  {w.title}
                </div>
                <div className="font-gothic text-[11px] text-white/35" style={{ marginTop: 2 }}>
                  {w.author}
                </div>
                <div className="font-gothic text-[11px] text-white/25 line-clamp-1" style={{ marginTop: 3, lineHeight: 1.5 }}>
                  {w.one_line}
                </div>
                <div className="font-gothic text-[10px] text-white/15" style={{ marginTop: 3 }}>
                  {w.year > 0 ? `${w.year}年` : ""}{w.reading_time_min > 0 ? ` / 約${w.reading_time_min}分` : ""} / {w.punchlines.length}フレーズ
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
