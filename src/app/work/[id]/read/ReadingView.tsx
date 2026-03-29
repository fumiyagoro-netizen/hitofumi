"use client";

import { useState, useMemo, useEffect } from "react";
import type { Work } from "@/types/content";
import BackButton from "@/components/BackButton";
import VerticalReader from "@/components/VerticalReader";
import { renderWithRuby } from "@/lib/ruby";
import { randomShuffle } from "@/lib/shuffle";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";

interface Props {
  work: Work;
  otherWorks: Work[];
}

export default function ReadingView({ work, otherWorks }: Props) {
  const [direction, setDirection] = useState<"horizontal" | "vertical">("horizontal");
  const [readable, setReadable] = useState(false);
  const [fontSize, setFontSize] = useState(16);

  const { addReadWork } = useUserData();

  useEffect(() => {
    addReadWork(work.work_id);
  }, [work.work_id, addReadWork]);

  const FONT_MIN = 12;
  const FONT_MAX = 24;
  const FONT_STEP = 2;

  const sections = work.sections;

  // 「他の作品を読む」を毎回シャッフル
  const shuffledOtherWorks = useMemo(() => randomShuffle(otherWorks).slice(0, 4), [otherWorks]);

  return (
    <div className={`flex flex-col ${direction === "vertical" ? "h-dvh overflow-hidden" : "min-h-dvh"}`}>
      {/* Sticky header */}
      <div
        className="sticky top-0 z-10 bg-[rgba(11,11,13,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
          <BackButton href={`/work/${work.work_id}`} />
          <div
            className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center"
            style={{ padding: "0 12px" }}
          >
            {work.title}
          </div>
          <div className="w-10" />
        </div>

        {/* Controls */}
        <div className="flex items-center" style={{ gap: 8 }}>
          {/* Direction toggle */}
          <div className="flex bg-white/[0.04] rounded-lg flex-1" style={{ padding: 2 }}>
            {(["horizontal", "vertical"] as const).map((dir) => (
              <button
                key={dir}
                onClick={() => setDirection(dir)}
                className="flex-1 rounded-md border-none text-xs font-gothic font-semibold cursor-pointer transition-all duration-200"
                style={{
                  padding: "8px 0",
                  background: direction === dir ? "rgba(108,92,231,0.2)" : "transparent",
                  color: direction === dir ? "var(--color-accent)" : "rgba(255,255,255,0.3)",
                }}
              >
                {dir === "horizontal" ? "横読み" : "縦読み"}
              </button>
            ))}
          </div>

          {/* Font size controls */}
          <div
            className="flex items-center rounded-lg overflow-hidden shrink-0"
            style={{
              border: "1px solid rgba(255,255,255,0.06)",
              background: "rgba(255,255,255,0.04)",
            }}
          >
            <button
              onClick={() => setFontSize((s) => Math.max(FONT_MIN, s - FONT_STEP))}
              className="font-gothic cursor-pointer border-none flex items-center justify-center"
              style={{
                width: 34,
                height: 32,
                background: "transparent",
                color: fontSize <= FONT_MIN ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.4)",
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 700 }}>A</span>
            </button>
            <div style={{ width: 1, height: 16, background: "rgba(255,255,255,0.08)" }} />
            <button
              onClick={() => setFontSize((s) => Math.min(FONT_MAX, s + FONT_STEP))}
              className="font-gothic cursor-pointer border-none flex items-center justify-center"
              style={{
                width: 34,
                height: 32,
                background: "transparent",
                color: fontSize >= FONT_MAX ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.4)",
              }}
            >
              <span style={{ fontSize: 16, fontWeight: 700 }}>A</span>
            </button>
          </div>

          {/* Readable toggle */}
          <button
            onClick={() => setReadable(!readable)}
            className="rounded-lg text-[11px] font-gothic font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap shrink-0"
            style={{
              padding: "8px 14px",
              border: readable
                ? "1px solid rgba(0,206,201,0.3)"
                : "1px solid rgba(255,255,255,0.06)",
              background: readable
                ? "rgba(0,206,201,0.1)"
                : "rgba(255,255,255,0.04)",
              color: readable
                ? "var(--color-accent-green)"
                : "rgba(255,255,255,0.3)",
            }}
          >
            {readable ? "読みやすく ON" : "読みやすく"}
          </button>
        </div>
      </div>

      {/* Readable indicator */}
      {readable && (
        <div
          className="flex items-center border-b"
          style={{
            padding: "10px 24px",
            gap: 8,
            background: "rgba(0,206,201,0.04)",
            borderColor: "rgba(0,206,201,0.08)",
          }}
        >
          <span
            className="text-[11px] font-gothic"
            style={{ color: "var(--color-accent-green)" }}
          >
            読みやすい言葉で表示中 — 文体・世界観はそのまま
          </span>
        </div>
      )}

      {/* ── Horizontal reading ── */}
      {direction === "horizontal" && (
        <div
          className="max-w-[640px] mx-auto w-full animate-fade-up"
          style={{ padding: "32px 28px 96px" }}
        >
          {sections.map((sec, si) => (
            <div
              key={sec.section_id}
              className="animate-fade-up"
              style={{ marginBottom: 48, animationDelay: `${si * 0.08}s` }}
            >
              {/* Section header */}
              <div className="flex items-center" style={{ gap: 10, marginBottom: 20 }}>
                <span
                  className="text-[11px] font-gothic font-bold rounded-md"
                  style={{
                    padding: "3px 10px",
                    color: readable ? "var(--color-accent-green)" : "var(--color-accent)",
                    background: readable
                      ? "rgba(0,206,201,0.1)"
                      : "rgba(108,92,231,0.1)",
                  }}
                >
                  {si + 1}
                </span>
                <span className="text-[13px] font-mincho font-semibold text-white/45">
                  {sec.title}
                </span>
                <div className="flex-1 h-px bg-white/[0.04]" />
              </div>

              {/* Text */}
              <div
                className="font-mincho leading-[2.2] text-white/[0.78] whitespace-pre-wrap"
                style={{ fontSize }}
              >
                {(readable ? sec.readable : sec.original).split("\n").map((line, li) => {
                  const isPunchline =
                    !readable && sec.punchline_ids.length > 0 && li === 0;
                  return (
                    <p
                      key={li}
                      style={{
                        marginBottom: 10,
                        ...(isPunchline
                          ? {
                              color: "#fff",
                              background:
                                "linear-gradient(90deg, rgba(108,92,231,0.12), transparent)",
                              borderLeft: "3px solid #6C5CE7",
                              paddingLeft: 14,
                              marginLeft: -17,
                              borderRadius: "0 4px 4px 0",
                            }
                          : {}),
                      }}
                    >
                      {renderWithRuby(line)}
                    </p>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Completion section */}
          <div style={{ padding: "48px 4px 32px" }}>
            <div className="text-center" style={{ marginBottom: 32 }}>
              <div
                className="text-[11px] font-gothic tracking-[0.2em] text-white/20"
                style={{ marginBottom: 8 }}
              >
                ― 読了 ―
              </div>
              <div className="font-mincho text-lg text-white/60">
                『{work.title}』
              </div>
            </div>

            <div className="flex flex-col" style={{ gap: 10, marginBottom: 32 }}>
              <Link
                href={`/work/${work.work_id}`}
                className="block text-center rounded-[14px] text-[13px] font-gothic no-underline"
                style={{
                  padding: "14px 20px",
                  color: "var(--color-accent)",
                  background: "rgba(108,92,231,0.08)",
                  border: "1px solid rgba(108,92,231,0.15)",
                }}
              >
                この作品のパンチラインを見る
              </Link>
              <Link
                href="/"
                className="block text-center rounded-[14px] text-[13px] font-gothic no-underline"
                style={{
                  padding: "14px 20px",
                  color: "rgba(255,255,255,0.4)",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                ← ホームに戻る
              </Link>
            </div>

            {shuffledOtherWorks.length > 0 && (
              <div>
                <div
                  className="font-gothic text-[12px] text-white/30"
                  style={{ marginBottom: 12 }}
                >
                  他の作品を読む
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {shuffledOtherWorks.map((w) => (
                    <Link
                      key={w.work_id}
                      href={`/work/${w.work_id}`}
                      className="flex items-center rounded-xl no-underline"
                      style={{
                        padding: "14px 16px",
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.04)",
                        gap: 14,
                      }}
                    >
                      <div
                        className="rounded-lg shrink-0"
                        style={{
                          width: 40,
                          height: 40,
                          background: `linear-gradient(135deg, ${w.gradient[0]}, ${w.gradient[1]})`,
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[14px] text-white/80 truncate">
                          {w.title}
                        </div>
                        <div className="font-gothic text-[11px] text-white/30">
                          {w.author}
                        </div>
                      </div>
                      <div className="font-gothic text-[10px] text-white/20 shrink-0">
                        約{w.reading_time_min}分
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Vertical reading — paginated ── */}
      {direction === "vertical" && (
        <VerticalReader
          sections={sections}
          readable={readable}
          fontSize={fontSize}
          work={work}
          otherWorks={otherWorks}
        />
      )}
    </div>
  );
}
