"use client";

import { useState, useCallback } from "react";
import type { Work } from "@/types/content";
import BackButton from "@/components/BackButton";
import PageFlip from "@/components/PageFlip";
import { renderWithRuby } from "@/lib/ruby";

interface Props {
  work: Work;
}

export default function ReadingView({ work }: Props) {
  const [direction, setDirection] = useState<"horizontal" | "vertical">("horizontal");
  const [readable, setReadable] = useState(false);
  const [vertPage, setVertPage] = useState(0);

  const sections = work.sections;
  const currentSection = sections[vertPage] ?? sections[0];

  const goNext = useCallback(() => {
    setVertPage((p) => Math.min(sections.length - 1, p + 1));
  }, [sections.length]);

  const goPrev = useCallback(() => {
    setVertPage((p) => Math.max(0, p - 1));
  }, []);

  return (
    <div className={`flex flex-col ${direction === "vertical" ? "h-dvh overflow-hidden" : "min-h-dvh"}`}>
      {/* Sticky header */}
      <div className="sticky top-0 z-10 bg-[rgba(11,11,13,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]" style={{ padding: "12px 20px" }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
          <BackButton href={`/work/${work.work_id}`} />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            {work.title}
          </div>
          <div className="w-10" />
        </div>

        {/* Controls */}
        <div className="flex items-center" style={{ gap: 8 }}>
          <div className="flex bg-white/[0.04] rounded-lg flex-1" style={{ padding: 2 }}>
            {(["horizontal", "vertical"] as const).map((dir) => (
              <button
                key={dir}
                onClick={() => { setDirection(dir); setVertPage(0); }}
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

          <button
            onClick={() => setReadable(!readable)}
            className="rounded-lg text-[11px] font-gothic font-semibold cursor-pointer transition-all duration-200 whitespace-nowrap"
            style={{
              padding: "8px 14px",
              border: readable ? "1px solid rgba(0,206,201,0.3)" : "1px solid rgba(255,255,255,0.06)",
              background: readable ? "rgba(0,206,201,0.1)" : "rgba(255,255,255,0.04)",
              color: readable ? "var(--color-accent-green)" : "rgba(255,255,255,0.3)",
            }}
          >
            {readable ? "読みやすく ON" : "読みやすく"}
          </button>
        </div>
      </div>

      {/* Readable indicator */}
      {readable && (
        <div className="flex items-center border-b" style={{ padding: "10px 24px", gap: 8, background: "rgba(0,206,201,0.04)", borderColor: "rgba(0,206,201,0.08)" }}>
          <span className="text-[11px] font-gothic" style={{ color: "var(--color-accent-green)" }}>
            読みやすい言葉で表示中 — 文体・世界観はそのまま
          </span>
        </div>
      )}

      {/* Horizontal reading */}
      {direction === "horizontal" && (
        <div className="max-w-[640px] mx-auto w-full animate-fade-up" style={{ padding: "32px 28px 96px" }}>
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
                    background: readable ? "rgba(0,206,201,0.1)" : "rgba(108,92,231,0.1)",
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
              <div className="font-mincho text-base leading-[2.2] text-white/[0.78] whitespace-pre-wrap">
                {(readable ? sec.readable : sec.original).split("\n").map((line, li) => {
                  const isPunchline = !readable && sec.punchline_ids.length > 0 && li === 0;
                  return (
                    <p
                      key={li}
                      style={{
                        marginBottom: 10,
                        ...(isPunchline
                          ? {
                              color: "#fff",
                              background: "linear-gradient(90deg, rgba(108,92,231,0.12), transparent)",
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

          <div className="text-center text-white/10" style={{ padding: "32px 0" }}>
            <div className="text-[11px] font-gothic tracking-[0.2em]">― つづく ―</div>
          </div>
        </div>
      )}

      {/* Vertical reading — page flip */}
      {direction === "vertical" && (
        <div className="flex-1 flex flex-col animate-fade-up min-h-0" style={{ padding: "12px 16px 16px" }}>
          {/* Section title */}
          <div className="text-center text-xs text-white/30 font-gothic" style={{ marginBottom: 12 }}>
            <span className="font-bold" style={{ color: readable ? "var(--color-accent-green)" : "var(--color-accent)" }}>
              {vertPage + 1}
            </span>
            <span className="opacity-30" style={{ margin: "0 10px" }}>|</span>
            {currentSection.title}
          </div>

          {/* Page with flip interaction */}
          <PageFlip
            page={vertPage}
            totalPages={sections.length}
            onNext={goNext}
            onPrev={goPrev}
          >
            <div
              className="w-full h-full rounded-2xl overflow-hidden relative flex flex-col"
              style={{
                padding: "28px 24px",
                background: "linear-gradient(145deg, rgba(35,33,30,0.95), rgba(25,24,22,0.98))",
                border: "1px solid rgba(255,255,255,0.06)",
                boxShadow: "0 4px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              {/* Paper texture overlay */}
              <div
                className="absolute inset-0 pointer-events-none rounded-2xl"
                style={{
                  background: "radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.02), transparent 70%)",
                }}
              />

              {/* Vertical text */}
              <div
                key={`${vertPage}-${readable}`}
                className="flex-1 min-h-0 overflow-x-auto overflow-y-hidden whitespace-pre-wrap"
                style={{
                  writingMode: "vertical-rl",
                  textOrientation: "mixed",
                  fontFamily: "var(--font-mincho), 'Shippori Mincho', serif",
                  fontSize: 16,
                  lineHeight: 2.4,
                  color: "rgba(255,255,255,0.78)",
                  paddingLeft: 8,
                }}
              >
                {renderWithRuby(readable ? currentSection.readable : currentSection.original)}
              </div>

              {/* Page edge shadow (book spine effect) */}
              <div
                className="absolute top-0 right-0 bottom-0 w-[3px] pointer-events-none"
                style={{
                  background: "linear-gradient(to left, rgba(0,0,0,0.2), transparent)",
                }}
              />
            </div>
          </PageFlip>

          {/* Progress bar */}
          <div style={{ padding: "16px 8px 0" }}>
            <div className="flex items-center" style={{ gap: 12 }}>
              <span className="text-[10px] text-white/20 font-gothic" style={{ minWidth: 20, textAlign: "right" }}>
                {sections.length}
              </span>
              <div className="flex-1 h-[2px] rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)", direction: "rtl" }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${((vertPage + 1) / sections.length) * 100}%`,
                    background: readable ? "var(--color-accent-green)" : "var(--color-accent)",
                    transition: "width 0.4s ease",
                  }}
                />
              </div>
              <span className="text-[10px] text-white/20 font-gothic" style={{ minWidth: 20 }}>
                {vertPage + 1}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
