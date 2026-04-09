"use client";

import { useMemo } from "react";
import { useUserData } from "@/contexts/UserDataContext";
import type { WorkMeta } from "@/types/content";
import BackButton from "@/components/BackButton";
import BookCover from "@/components/BookCover";
import GenreTag from "@/components/GenreTag";
import Link from "next/link";

interface Props {
  allWorks: WorkMeta[];
}

export default function BookshelfView({ allWorks }: Props) {
  const { bookshelf, toggleBookshelf, getWorkProgress } = useUserData();

  const workMap = useMemo(() => new Map(allWorks.map((w) => [w.work_id, w])), [allWorks]);

  const works = bookshelf
    .map((id) => workMap.get(id))
    .filter(Boolean) as WorkMeta[];

  return (
    <div className="min-h-dvh">
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center justify-between">
          <BackButton href="/" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            マイ本棚
          </div>
          <div className="w-10" />
        </div>
      </div>

      <div style={{ padding: "20px 20px 80px" }}>
        {works.length === 0 ? (
          <div className="flex flex-col items-center justify-center" style={{ padding: "80px 20px" }}>
            <div className="text-[40px] mb-4" style={{ opacity: 0.15 }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.3 }}>
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </div>
            <div className="font-gothic text-[14px] text-white/30 text-center">
              本棚はまだ空です
            </div>
            <div className="font-gothic text-[12px] text-white/15 text-center" style={{ marginTop: 6 }}>
              作品ページの本棚ボタンで<br />お気に入りの本を追加できます
            </div>
          </div>
        ) : (
          <>
            <div className="font-gothic text-[13px] text-white/25" style={{ marginBottom: 16 }}>
              {works.length}冊の本
            </div>
            <div className="flex flex-col" style={{ gap: 12 }}>
              {works.map((work) => {
                const progress = getWorkProgress(work.work_id);
                const ratio = progress
                  ? progress.direction === "vertical" && progress.totalPages > 1
                    ? progress.page / (progress.totalPages - 1)
                    : progress.scrollRatio ?? 0
                  : 0;

                return (
                  <Link
                    key={work.work_id}
                    href={`/work/${work.work_id}`}
                    className="no-underline"
                  >
                    <div
                      className="flex rounded-2xl overflow-hidden transition-transform duration-200 hover:scale-[1.01] active:scale-[0.98]"
                      style={{
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.06)",
                      }}
                    >
                      {/* Book cover thumbnail */}
                      <div className="shrink-0">
                        <BookCover
                          gradient={work.gradient as [string, string]}
                          size="md"
                          style={{ width: 80, height: 110, borderRadius: "12px 0 0 12px" }}
                        >
                          <div style={{ padding: "0 8px 8px" }}>
                            <div className="font-mincho text-[10px] font-bold leading-[1.4] text-white">
                              {work.title}
                            </div>
                          </div>
                        </BookCover>
                      </div>

                      {/* Work info */}
                      <div className="flex-1 flex flex-col justify-between" style={{ padding: "14px 16px 14px 16px", minWidth: 0 }}>
                        <div>
                          <div className="flex items-center" style={{ gap: 8, marginBottom: 4 }}>
                            <GenreTag genre={work.genre} size="sm" />
                          </div>
                          <div className="font-mincho text-[15px] font-bold text-white/90 truncate" style={{ marginBottom: 2 }}>
                            {work.title}
                          </div>
                          <div className="font-gothic text-[11px] text-white/40">
                            {work.author}（{work.year}年）
                          </div>
                        </div>

                        <div className="flex items-center justify-between" style={{ marginTop: 8 }}>
                          {/* Progress bar */}
                          {ratio > 0 ? (
                            <div className="flex items-center flex-1" style={{ gap: 6 }}>
                              <div className="flex-1 rounded-full overflow-hidden" style={{ height: 3, background: "rgba(255,255,255,0.06)" }}>
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.round(ratio * 100))}%`,
                                    background: "linear-gradient(90deg, #00B894, #55EFC4)",
                                  }}
                                />
                              </div>
                              <span className="font-gothic text-[10px] text-white/30 shrink-0">
                                {Math.round(ratio * 100)}%
                              </span>
                            </div>
                          ) : (
                            <div className="font-gothic text-[10px] text-white/20">
                              約{work.reading_time_min}分 / {work.char_count.toLocaleString()}字
                            </div>
                          )}

                          {/* Remove button */}
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              toggleBookshelf(work.work_id);
                            }}
                            className="shrink-0 flex items-center justify-center border-none cursor-pointer"
                            style={{
                              width: 28,
                              height: 28,
                              marginLeft: 8,
                              borderRadius: 8,
                              background: "rgba(255,255,255,0.04)",
                            }}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeLinecap="round">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
