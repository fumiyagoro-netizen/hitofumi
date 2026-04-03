"use client";

import type { Punchline, WorkMeta } from "@/types/content";
import BookCover from "@/components/BookCover";
import Link from "next/link";

interface Props {
  punchline: Punchline;
  work: WorkMeta;
  size?: "normal" | "hero";
  href?: string;
}

export default function PunchlineCard({ punchline, work, size = "normal", href }: Props) {
  const isHero = size === "hero";

  return (
    <Link
      href={href ?? `/punchline/${punchline.id}`}
      className="block flex-shrink-0 transition-transform duration-200 active:scale-[0.97] hover:scale-[1.03]"
      style={{ width: isHero ? "100%" : 150 }}
    >
      <BookCover
        gradient={punchline.gradient as [string, string]}
        size={isHero ? "lg" : "md"}
        style={{
          width: "100%",
          height: isHero ? "auto" : 200,
          minHeight: isHero ? 200 : undefined,
        }}
      >
        <div style={{ padding: isHero ? "48px 28px 32px" : "0 12px 12px" }}>
          {isHero && (
            <span className="inline-block text-[10px] font-gothic font-medium rounded-full px-2.5 py-0.5 mb-5 bg-black/25 text-white/90">
              今日のひとふみ
            </span>
          )}
          <div
            className="font-murecho font-bold text-white whitespace-pre-line"
            style={{
              fontSize: isHero ? 30 : 14,
              lineHeight: isHero ? 1.7 : 1.6,
              marginBottom: isHero ? 16 : 6,
              display: isHero ? undefined : "-webkit-box",
              WebkitLineClamp: isHero ? undefined : 4,
              WebkitBoxOrient: isHero ? undefined : ("vertical" as const),
              overflow: isHero ? undefined : "hidden",
            }}
          >
            {punchline.text}
          </div>
          <div className="text-[9px] text-white/55 font-gothic">
            {isHero ? `${work.author}「${work.title}」— タップして背景を知る` : work.author}
          </div>
        </div>
      </BookCover>
    </Link>
  );
}
