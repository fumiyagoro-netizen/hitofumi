"use client";

import type { Punchline, Work } from "@/types/content";
import Link from "next/link";

interface Props {
  punchline: Punchline;
  work: Work;
  size?: "normal" | "hero";
}

export default function PunchlineCard({ punchline, work, size = "normal" }: Props) {
  const isHero = size === "hero";

  return (
    <Link
      href={`/punchline/${punchline.id}`}
      className="block flex-shrink-0 transition-transform duration-200 active:scale-[0.97] hover:scale-[1.03]"
      style={{ width: isHero ? "100%" : 150 }}
    >
      <div
        className="relative overflow-hidden flex flex-col justify-end"
        style={{
          height: isHero ? "auto" : 200,
          minHeight: isHero ? 200 : undefined,
          borderRadius: isHero ? 18 : 14,
          background: `linear-gradient(160deg, ${punchline.gradient[0]}, ${punchline.gradient[1]})`,
          padding: isHero ? "48px 28px 32px" : 14,
        }}
      >
        {/* Decorative glow */}
        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(ellipse at 80% 20%, rgba(255,255,255,0.1), transparent 60%)",
          }}
        />
        {/* Bottom shadow */}
        <div
          className="absolute inset-0"
          style={{
            background: isHero
              ? "linear-gradient(to top, rgba(0,0,0,0.5), transparent 60%)"
              : "linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 55%)",
          }}
        />

        <div className="relative z-[1]">
          {isHero && (
            <span className="inline-block text-[10px] font-gothic font-medium rounded-full px-2.5 py-0.5 mb-5 bg-black/25 text-white/90">
              今日のひとふみ
            </span>
          )}
          <div
            className="font-mincho font-bold text-white whitespace-pre-line"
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
      </div>
    </Link>
  );
}
