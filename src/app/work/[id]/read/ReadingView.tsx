"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import type { Work, WorkMeta } from "@/types/content";
import BackButton from "@/components/BackButton";
import BookCover from "@/components/BookCover";
import VerticalReader from "@/components/VerticalReader";
import BookmarkPanel from "@/components/BookmarkPanel";
import PunchlinePanel from "@/components/PunchlinePanel";
import { renderWithRuby } from "@/lib/ruby";
import { renderLineWithHighlights } from "@/lib/highlight";
import { randomShuffle } from "@/lib/shuffle";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";
import { getWorkProgress as getWorkProgressDirect, saveReadingProgress as saveProgressDirect } from "@/lib/storage";

interface Props {
  work: Work;
  otherWorks: WorkMeta[];
  sameAuthorWorks: WorkMeta[];
  sameGenreWorks: WorkMeta[];
}

export default function ReadingView({ work, otherWorks, sameAuthorWorks, sameGenreWorks }: Props) {
  const { addReadWork, saveReadingProgress, getWorkBookmarks, addBookmark, updateBookmarkNote, removeBookmark } = useUserData();

  // ── Client-only mount: read localStorage AFTER hydration ──
  const [mounted, setMounted] = useState(false);
  const [direction, setDirection] = useState<"horizontal" | "vertical">("horizontal");
  const [readable, setReadable] = useState(false);
  const [fontSize, setFontSize] = useState(16);
  const progressRef = useRef<number>(0);

  useEffect(() => {
    const saved = getWorkProgressDirect(work.work_id);
    if (saved) {
      const dir = saved.direction === "vertical" ? "vertical" : "horizontal";
      setDirection(dir);
      if (saved.direction === "vertical" && saved.scrollRatio != null) {
        // scrollRatio stores the 0-1 progress directly
        progressRef.current = saved.scrollRatio;
      } else if (saved.direction === "vertical" && saved.totalPages) {
        // Legacy fallback: compute from page/totalPages
        const textPages = Math.max(1, saved.totalPages - 1);
        progressRef.current = textPages > 0 ? (saved.page ?? 0) / textPages : 0;
      } else {
        progressRef.current = saved.scrollRatio ?? 0;
      }
    }
    setMounted(true);
  }, [work.work_id]);

  useEffect(() => {
    addReadWork(work.work_id);
  }, [work.work_id, addReadWork]);

  // ── Vertical reader progress callback ──
  const handleVerticalProgress = useCallback(
    (progress: number, page: number, totalPages: number) => {
      progressRef.current = progress;
      saveReadingProgress({
        workId: work.work_id,
        page,
        totalPages,
        direction: "vertical",
        scrollRatio: progress, // Store 0-1 progress directly for reliable restore
        updatedAt: Date.now(),
      });
    },
    [work.work_id, saveReadingProgress],
  );

  // ── Horizontal scroll progress persistence ──
  const horizontalRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const saveHorizontalProgress = useCallback(() => {
    saveProgressDirect({
      workId: work.work_id,
      page: 0,
      totalPages: 1,
      direction: "horizontal",
      scrollRatio: progressRef.current,
      updatedAt: Date.now(),
    });
  }, [work.work_id]);

  // "Confirmed" scroll position: updated on every user scroll event.
  // Used to detect and correct iOS momentum scroll that continues
  // after the user switches away from the app.
  const confirmedRatioRef = useRef(0);
  const lastScrollTimeRef = useRef(0);

  const handleHorizontalScroll = useCallback(() => {
    const docEl = document.documentElement;
    const scrollable = docEl.scrollHeight - docEl.clientHeight;
    if (scrollable > 0) {
      progressRef.current = window.scrollY / scrollable;
    }
    // Track confirmed position and timing
    confirmedRatioRef.current = progressRef.current;
    lastScrollTimeRef.current = Date.now();

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(saveHorizontalProgress, 500);
  }, [saveHorizontalProgress]);

  // Register window scroll listener for horizontal mode
  useEffect(() => {
    if (!mounted || direction !== "horizontal") return;
    window.addEventListener("scroll", handleHorizontalScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleHorizontalScroll);
  }, [mounted, direction, handleHorizontalScroll]);

  // Flush horizontal progress on unmount or page leave
  const flushHorizontalSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = undefined;
    }
    saveHorizontalProgress();
  }, [saveHorizontalProgress]);

  // Track direction in a ref so event handlers have fresh value
  const directionRef = useRef(direction);
  directionRef.current = direction;

  // Save progress on page leave & restore on return
  // PWAs don't always fire beforeunload, so we use multiple events.
  // iOS issue: momentum scroll continues after app switch, causing
  // the page to jump forward. We detect this and restore position.
  useEffect(() => {
    // Position saved when app went to background
    let savedRatioOnHide: number | null = null;

    const flush = () => {
      if (directionRef.current === "horizontal") flushHorizontalSave();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        // Save the confirmed position (before any momentum drift)
        savedRatioOnHide = confirmedRatioRef.current;
        flush();
      } else if (document.visibilityState === "visible" && savedRatioOnHide !== null) {
        // App returned to foreground — check if scroll drifted
        const docEl = document.documentElement;
        const scrollable = docEl.scrollHeight - docEl.clientHeight;
        const currentRatio = scrollable > 0 ? window.scrollY / scrollable : 0;
        const drift = Math.abs(currentRatio - savedRatioOnHide);

        if (drift > 0.02 && scrollable > 0) {
          // Scroll drifted significantly (>2%) — restore to saved position
          window.scrollTo(0, savedRatioOnHide * scrollable);
          progressRef.current = savedRatioOnHide;
          confirmedRatioRef.current = savedRatioOnHide;
        }
        savedRatioOnHide = null;
      }
    };

    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", handleVisibility);
      // Also flush on component unmount (SPA navigation)
      flush();
    };
  }, [flushHorizontalSave]);

  // Periodic auto-save every 5 seconds (catches cases where events don't fire)
  useEffect(() => {
    if (!mounted || direction !== "horizontal") return;
    const interval = setInterval(() => {
      if (progressRef.current > 0) {
        saveHorizontalProgress();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [mounted, direction, saveHorizontalProgress]);

  // Restore horizontal scroll position (only after client mount)
  useEffect(() => {
    if (!mounted || direction !== "horizontal") return;
    // Use a small timeout to ensure DOM is fully rendered with content
    const timer = setTimeout(() => {
      if (progressRef.current <= 0) return;
      const docEl = document.documentElement;
      const scrollable = docEl.scrollHeight - docEl.clientHeight;
      window.scrollTo(0, progressRef.current * scrollable);
    }, 50);
    return () => clearTimeout(timer);
  }, [mounted, direction, readable]);

  // Direction switch handler
  const handleDirectionSwitch = useCallback((newDir: "horizontal" | "vertical") => {
    if (newDir === direction) return;

    // Capture current progress before switching
    if (direction === "horizontal") {
      const docEl = document.documentElement;
      const scrollable = docEl.scrollHeight - docEl.clientHeight;
      progressRef.current = scrollable > 0 ? window.scrollY / scrollable : 0;
    }
    // For vertical → horizontal, progressRef is already updated by onProgressChange

    // Clear any pending horizontal scroll save timer to prevent stale data overwrite
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = undefined;
    }

    // Immediately persist the new direction to localStorage
    // so "続きを読む" always reflects the latest mode
    saveProgressDirect({
      workId: work.work_id,
      page: 0,
      totalPages: 1,
      direction: newDir,
      scrollRatio: progressRef.current,
      updatedAt: Date.now(),
    });

    setDirection(newDir);
  }, [direction, work.work_id]);

  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showPunchlines, setShowPunchlines] = useState(false);

  // ── Bookmark mode: tap anywhere to place a bookmark ──
  const [bookmarkMode, setBookmarkMode] = useState(false);
  const [bookmarkPopup, setBookmarkPopup] = useState<{
    x: number;
    y: number;
    excerpt: string;
    sectionIndex: number;
    charOffset: number;
  } | null>(null);
  const [bookmarkNote, setBookmarkNote] = useState("");
  const [shareToast, setShareToast] = useState<string | null>(null);

  // Find text at a given screen coordinate
  const getTextAtPoint = useCallback((clientX: number, clientY: number) => {
    let textNode: Node | null = null;
    let offset = 0;

    if (document.caretRangeFromPoint) {
      const range = document.caretRangeFromPoint(clientX, clientY);
      if (range) {
        textNode = range.startContainer;
        offset = range.startOffset;
      }
    }

    if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return null;

    const fullText = textNode.textContent || "";
    const start = Math.max(0, offset - 15);
    const end = Math.min(fullText.length, offset + 15);
    const excerpt = fullText.slice(start, end).trim();
    if (excerpt.length < 1) return null;

    let el: Node | null = textNode;
    while (el && !(el instanceof HTMLElement && el.dataset.sectionIndex)) {
      el = el.parentNode;
    }
    const sectionIndex = el instanceof HTMLElement ? parseInt(el.dataset.sectionIndex || "0", 10) : 0;

    return { excerpt, sectionIndex, charOffset: offset };
  }, []);

  // Bookmark mode tap handler
  const handleBookmarkTap = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!bookmarkMode) return;
    e.preventDefault();
    e.stopPropagation();

    const clientX = "touches" in e ? e.changedTouches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.changedTouches[0].clientY : e.clientY;

    const info = getTextAtPoint(clientX, clientY);
    if (info) {
      if (navigator.vibrate) navigator.vibrate(20);
      setBookmarkPopup({ x: clientX, y: clientY, ...info });
      setBookmarkNote("");
    }
  }, [bookmarkMode, getTextAtPoint]);

  // Save bookmark from popup
  const handleSaveBookmark = useCallback(() => {
    if (!bookmarkPopup) return;
    addBookmark({
      workId: work.work_id,
      sectionIndex: bookmarkPopup.sectionIndex,
      charOffset: bookmarkPopup.charOffset,
      excerpt: bookmarkPopup.excerpt,
      note: bookmarkNote,
    });
    setBookmarkPopup(null);
    setBookmarkNote("");
  }, [bookmarkPopup, bookmarkNote, work.work_id, addBookmark]);

  // Share excerpt from bookmark popup
  const handleShareExcerpt = useCallback(async () => {
    if (!bookmarkPopup) return;
    const url = typeof window !== "undefined"
      ? `${window.location.origin}/work/${work.work_id}`
      : "";
    const text = `「${bookmarkPopup.excerpt}」\n── ${work.author}『${work.title}』\n\n#ひとふみ #文学`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ text, url });
        setBookmarkPopup(null);
        return;
      } catch {
        // User cancelled or not supported
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShareToast("コピーしました");
      setTimeout(() => setShareToast(null), 2000);
      setBookmarkPopup(null);
    } catch {
      setShareToast("コピーできませんでした");
      setTimeout(() => setShareToast(null), 2000);
    }
  }, [bookmarkPopup, work]);

  const workBookmarks = useMemo(() => getWorkBookmarks(work.work_id), [getWorkBookmarks, work.work_id]);
  const [jumpToBookmarkId, setJumpToBookmarkId] = useState<string | null>(null);

  const FONT_MIN = 12;
  const FONT_MAX = 24;
  const FONT_STEP = 2;

  const sections = work.sections;
  const hasReadable = sections.some((s) => !!s.readable);

  // ── Punchline → section index mapping ──
  const punchlineSectionMap = useMemo(() => {
    const map = new Map<string, number>();
    sections.forEach((sec, si) => {
      for (const pid of sec.punchline_ids) {
        if (!map.has(pid)) map.set(pid, si);
      }
    });
    return map;
  }, [sections]);

  // 「他の作品を読む」を毎回シャッフル
  const shuffledOtherWorks = useMemo(() => randomShuffle(otherWorks).slice(0, 4), [otherWorks]);

  // Show skeleton while reading direction/position from localStorage
  if (!mounted) {
    return (
      <div className="flex flex-col min-h-dvh">
        <div
          className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
          style={{ padding: "12px 20px" }}
        >
          <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
            <BackButton href={`/work/${work.work_id}`} />
            <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
              {work.title}
            </div>
            <div style={{ width: 40 }} />
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-white/15 text-sm font-gothic">読み込み中…</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${direction === "vertical" ? "h-dvh overflow-hidden" : "min-h-dvh"}`}>
      {/* Sticky header */}
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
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
          <Link
            href="/"
            className="flex items-center justify-center no-underline"
            style={{ width: 40, height: 40, color: "rgba(255,255,255,0.35)" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </Link>
        </div>

        {/* Controls */}
        <div className="flex items-center" style={{ gap: 8 }}>
          {/* Direction toggle */}
          <div className="flex bg-white/[0.04] rounded-lg flex-1" style={{ padding: 2 }}>
            {(["horizontal", "vertical"] as const).map((dir) => (
              <button
                key={dir}
                onClick={() => handleDirectionSwitch(dir)}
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

          {/* Readable toggle (only show when readable text exists) */}
          {hasReadable && (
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
          )}
        </div>
      </div>

      {/* Readable indicator removed — "読みやすく ON" button is sufficient */}

      {/* ── Horizontal reading ── */}
      {direction === "horizontal" && (
        <div
          ref={horizontalRef}
          onClick={bookmarkMode ? handleBookmarkTap : undefined}
          className="max-w-[640px] mx-auto w-full animate-fade-up"
          style={{
            padding: "32px 28px 96px",
            ...(bookmarkMode ? {
              WebkitTouchCallout: "none",
              WebkitUserSelect: "none",
              userSelect: "none" as const,
              cursor: "crosshair",
            } : {}),
          }}
        >
          {sections.map((sec, si) => (
            <div
              key={sec.section_id}
              data-section-index={si}
              className="animate-fade-up"
              style={{ marginBottom: 48, animationDelay: `${Math.min(si * 0.08, 0.5)}s` }}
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
                {sec.punchline_ids.length > 0 && (
                  <span
                    className="text-[11px] font-gothic shrink-0"
                    style={{ color: work.gradient[0], opacity: 0.6 }}
                    title="この章にひとふみがあります"
                  >
                    ✦ {sec.punchline_ids.length}
                  </span>
                )}
                <div className="flex-1 h-px bg-white/[0.04]" />
              </div>

              {/* Text */}
              <div
                className="font-mincho leading-[2.2] text-white/[0.78] whitespace-pre-wrap"
                style={{ fontSize }}
              >
                {(readable && sec.readable ? sec.readable : sec.original).split("\n").map((line, li) => (
                    <p key={li} style={{ marginBottom: 10 }}>
                      {workBookmarks.length > 0
                        ? renderLineWithHighlights(line, workBookmarks, si)
                        : renderWithRuby(line)}
                    </p>
                ))}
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
                この作品のひとふみを見る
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

            {sameAuthorWorks.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                  <div className="font-gothic text-[12px] text-white/30">
                    {work.author}の他の作品
                  </div>
                  <Link
                    href={`/author/${encodeURIComponent(work.author)}`}
                    className="font-gothic text-[11px] no-underline"
                    style={{ color: "var(--color-accent)" }}
                  >
                    すべて見る
                  </Link>
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {sameAuthorWorks.map((w) => (
                    <Link
                      key={w.work_id}
                      href={`/work/${w.work_id}`}
                      className="flex items-center rounded-xl no-underline"
                      style={{ padding: "14px 16px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.04)", gap: 14 }}
                    >
                      <BookCover gradient={w.gradient as [string, string]} size="sm" style={{ width: 40, height: 54 }} />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[14px] text-white/80 truncate">{w.title}</div>
                        <div className="font-gothic text-[11px] text-white/30">{w.author}</div>
                      </div>
                      <div className="font-gothic text-[10px] text-white/20 shrink-0">約{w.reading_time_min}分</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {sameGenreWorks.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                  <div className="font-gothic text-[12px] text-white/30">
                    同じジャンル（{work.genre}）の作品
                  </div>
                  <Link
                    href={`/genre/${encodeURIComponent(work.genre)}`}
                    className="font-gothic text-[11px] no-underline"
                    style={{ color: "var(--color-accent)" }}
                  >
                    すべて見る
                  </Link>
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {sameGenreWorks.map((w) => (
                    <Link
                      key={w.work_id}
                      href={`/work/${w.work_id}`}
                      className="flex items-center rounded-xl no-underline"
                      style={{ padding: "14px 16px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.04)", gap: 14 }}
                    >
                      <BookCover gradient={w.gradient as [string, string]} size="sm" style={{ width: 40, height: 54 }} />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[14px] text-white/80 truncate">{w.title}</div>
                        <div className="font-gothic text-[11px] text-white/30">{w.author}</div>
                      </div>
                      <div className="font-gothic text-[10px] text-white/20 shrink-0">約{w.reading_time_min}分</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {sameAuthorWorks.length === 0 && sameGenreWorks.length === 0 && shuffledOtherWorks.length > 0 && (
              <div>
                <div className="font-gothic text-[12px] text-white/30" style={{ marginBottom: 12 }}>
                  他の作品を読む
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {shuffledOtherWorks.map((w) => (
                    <Link
                      key={w.work_id}
                      href={`/work/${w.work_id}`}
                      className="flex items-center rounded-xl no-underline"
                      style={{ padding: "14px 16px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.04)", gap: 14 }}
                    >
                      <BookCover gradient={w.gradient as [string, string]} size="sm" style={{ width: 40, height: 54 }} />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[14px] text-white/80 truncate">{w.title}</div>
                        <div className="font-gothic text-[11px] text-white/30">{w.author}</div>
                      </div>
                      <div className="font-gothic text-[10px] text-white/20 shrink-0">約{w.reading_time_min}分</div>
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
          sameAuthorWorks={sameAuthorWorks}
          sameGenreWorks={sameGenreWorks}
          initialProgress={progressRef.current}
          onProgressChange={handleVerticalProgress}
          bookmarks={workBookmarks}
          jumpToBookmarkId={jumpToBookmarkId}
          onJumpComplete={() => setJumpToBookmarkId(null)}
          bookmarkMode={bookmarkMode}
          punchlineSectionMap={punchlineSectionMap}
          onBookmarkTap={(clientX, clientY) => {
            const info = getTextAtPoint(clientX, clientY);
            if (info) {
              if (navigator.vibrate) navigator.vibrate(20);
              setBookmarkPopup({ x: clientX, y: clientY, ...info });
              setBookmarkNote("");
            }
          }}
        />
      )}

      {/* ── Bookmark mode indicator ── */}
      {bookmarkMode && !bookmarkPopup && (
        <div
          style={{
            position: "fixed",
            bottom: "calc(80px + env(safe-area-inset-bottom, 0px))",
            left: 0,
            right: 0,
            zIndex: 40,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
            animation: "fadeIn 0.2s ease",
          }}
        >
          <div
            className="flex items-center rounded-full font-gothic text-[12px] font-semibold"
            style={{
              padding: "8px 18px",
              gap: 6,
              background: "rgba(253,203,110,0.15)",
              border: "1px solid rgba(253,203,110,0.3)",
              color: "#FDCB6E",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="#FDCB6E" stroke="#FDCB6E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            テキストをタップして付箋を貼る
          </div>
        </div>
      )}

      {/* ── Bottom action buttons ── */}
      <div
        style={{
          position: "fixed",
          bottom: "calc(56px + env(safe-area-inset-bottom, 0px))",
          right: 20,
          zIndex: 40,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 10,
        }}
      >
        {/* Punchline panel toggle */}
        {work.punchlines.length > 0 && !bookmarkMode && (
          <button
            onClick={() => setShowPunchlines(true)}
            className="flex items-center justify-center rounded-full border-none cursor-pointer transition-all duration-200"
            style={{
              width: 44,
              height: 44,
              background: `linear-gradient(135deg, ${work.gradient[0]}20, ${work.gradient[1]}10)`,
              border: `1px solid ${work.gradient[0]}30`,
              boxShadow: `0 4px 16px rgba(0,0,0,0.3)`,
              fontSize: 16,
              color: work.gradient[0],
            }}
            aria-label="ひとふみ一覧"
          >
            ✦
          </button>
        )}

        {/* Bookmark mode toggle */}
        <button
          onClick={() => { setBookmarkMode(!bookmarkMode); setBookmarkPopup(null); }}
          className="flex items-center justify-center rounded-full border-none cursor-pointer transition-all duration-200"
          style={{
            width: 52,
            height: 52,
            background: bookmarkMode
              ? "linear-gradient(135deg, #FDCB6E, #F0932B)"
              : workBookmarks.length > 0
                ? "rgba(253,203,110,0.15)"
                : "rgba(255,255,255,0.1)",
            border: bookmarkMode
              ? "2px solid #FDCB6E"
              : workBookmarks.length > 0
                ? "1px solid rgba(253,203,110,0.3)"
                : "1px solid rgba(255,255,255,0.1)",
            boxShadow: bookmarkMode
              ? "0 4px 24px rgba(253,203,110,0.5)"
              : "0 4px 20px rgba(0,0,0,0.4)",
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill={bookmarkMode ? "#1a1a1f" : workBookmarks.length > 0 ? "#FDCB6E" : "none"}
            stroke={bookmarkMode ? "#1a1a1f" : workBookmarks.length > 0 ? "#FDCB6E" : "rgba(255,255,255,0.5)"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
          {bookmarkMode && (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#1a1a1f" strokeWidth="3" strokeLinecap="round" style={{ position: "absolute", top: 10, right: 10 }}>
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          )}
        </button>

        {/* View bookmarks list */}
        {workBookmarks.length > 0 && !bookmarkMode && (
          <button
            onClick={() => setShowBookmarks(true)}
            className="flex items-center rounded-full border-none cursor-pointer"
            style={{
              padding: "8px 14px",
              gap: 5,
              background: "rgba(253,203,110,0.12)",
              border: "1px solid rgba(253,203,110,0.25)",
              boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="#FDCB6E" stroke="#FDCB6E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            <span className="font-gothic text-[11px] font-semibold" style={{ color: "#FDCB6E" }}>
              {workBookmarks.length}件
            </span>
          </button>
        )}
      </div>

      {/* ── Bookmark popup (from tap in bookmark mode) ── */}
      {bookmarkPopup && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.5)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            animation: "fadeIn 0.15s ease",
          }}
          onClick={() => setBookmarkPopup(null)}
        >
          <div
            className="rounded-2xl"
            style={{
              width: "min(300px, calc(100vw - 40px))",
              padding: "20px",
              background: "#222228",
              border: "1px solid rgba(253,203,110,0.2)",
              boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Excerpt preview */}
            <div
              className="font-mincho text-[12px] text-white/50 leading-[1.6]"
              style={{
                marginBottom: 10,
                borderLeft: "2px solid rgba(253,203,110,0.4)",
                paddingLeft: 8,
              }}
            >
              「{bookmarkPopup.excerpt}」
            </div>

            {/* Note input */}
            <textarea
              autoFocus
              value={bookmarkNote}
              onChange={(e) => setBookmarkNote(e.target.value)}
              placeholder="メモを入力（任意）"
              className="w-full rounded-lg font-gothic text-[12px] text-white/70 placeholder:text-white/20 border-none outline-none resize-none"
              style={{
                padding: "8px 10px",
                background: "rgba(255,255,255,0.06)",
                minHeight: 50,
                marginBottom: 10,
              }}
            />

            {/* Actions */}
            <div className="flex justify-end" style={{ gap: 8 }}>
              <button
                onClick={() => setBookmarkPopup(null)}
                className="font-gothic text-[11px] text-white/30 border-none cursor-pointer rounded-lg"
                style={{ padding: "7px 12px", background: "rgba(255,255,255,0.04)" }}
              >
                キャンセル
              </button>
              <button
                onClick={handleShareExcerpt}
                className="font-gothic text-[11px] font-semibold border-none cursor-pointer rounded-lg flex items-center"
                style={{
                  padding: "7px 14px",
                  gap: 4,
                  background: "linear-gradient(135deg, #6C5CE7, #A29BFE)",
                  color: "#fff",
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
                シェア
              </button>
              <button
                onClick={handleSaveBookmark}
                className="font-gothic text-[11px] font-semibold border-none cursor-pointer rounded-lg flex items-center"
                style={{
                  padding: "7px 14px",
                  gap: 4,
                  background: "linear-gradient(135deg, #FDCB6E, #F0932B)",
                  color: "#1a1a1f",
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
                付箋
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ── Bookmark panel ── */}
      {showBookmarks && (
        <BookmarkPanel
          bookmarks={workBookmarks}
          workTitle={work.title}
          onUpdateNote={updateBookmarkNote}
          onRemove={removeBookmark}
          onClose={() => setShowBookmarks(false)}
          onJumpTo={(bookmarkId) => {
            setShowBookmarks(false);
            if (direction === "vertical") {
              setJumpToBookmarkId(bookmarkId);
            } else {
              requestAnimationFrame(() => {
                let el = document.getElementById(`bookmark-${bookmarkId}`);
                if (!el) {
                  const bm = workBookmarks.find((b) => b.id === bookmarkId);
                  if (bm) {
                    el = document.querySelector(`[data-section-index="${bm.sectionIndex}"]`) as HTMLElement | null;
                  }
                }
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "center" });
                  if (el.id?.startsWith("bookmark-")) {
                    el.style.transition = "background 0.3s ease";
                    el.style.background = "rgba(253,203,110,0.5)";
                    setTimeout(() => {
                      el!.style.background = "rgba(253,203,110,0.18)";
                    }, 1200);
                  }
                }
              });
            }
          }}
        />
      )}

      {/* ── Punchline panel ── */}
      {showPunchlines && (
        <PunchlinePanel
          punchlines={work.punchlines}
          workTitle={work.title}
          gradient={work.gradient}
          onClose={() => setShowPunchlines(false)}
          onJumpTo={(punchlineId) => {
            setShowPunchlines(false);
            const sectionIndex = punchlineSectionMap.get(punchlineId);
            if (sectionIndex == null) return;

            if (direction === "vertical") {
              // Jump to punchline section in vertical reader
              // Use the same pattern as bookmark jumping — find the section element
              requestAnimationFrame(() => {
                const el = document.querySelector(`[data-section-index="${sectionIndex}"]`) as HTMLElement | null;
                if (!el) return;
                const inner = document.querySelector("[style*='writing-mode']") as HTMLElement | null;
                if (!inner) return;

                const saved = inner.style.transform;
                const savedT = inner.style.transition;
                inner.style.transition = "none";
                inner.style.transform = "translateX(0)";
                void inner.offsetHeight;

                const innerRect = inner.getBoundingClientRect();
                const elRect = el.getBoundingClientRect();
                const dist = innerRect.right - elRect.right;
                const outer = inner.parentElement;
                const pageWidth = outer?.clientWidth || 1;
                const textPages = Math.max(1, Math.ceil(inner.offsetWidth / pageWidth));
                const targetPage = Math.max(0, Math.min(Math.floor(dist / pageWidth), textPages - 1));

                inner.style.transform = saved;
                inner.style.transition = savedT;

                // Dispatch a custom event that VerticalReader listens for
                window.dispatchEvent(new CustomEvent("hitofumi-jump-page", { detail: { page: targetPage } }));
              });
            } else {
              // Horizontal: scroll to the section
              requestAnimationFrame(() => {
                const el = document.querySelector(`[data-section-index="${sectionIndex}"]`) as HTMLElement | null;
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "start" });
                  // Brief flash effect
                  const header = el.querySelector(".flex.items-center") as HTMLElement | null;
                  if (header) {
                    header.style.transition = "background 0.3s ease";
                    header.style.background = `${work.gradient[0]}20`;
                    setTimeout(() => { header.style.background = "transparent"; }, 1500);
                  }
                }
              });
            }
          }}
        />
      )}

      {/* Share toast */}
      {shareToast && (
        <div
          style={{
            position: "fixed",
            bottom: 100,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 60,
            background: "rgba(0,0,0,0.85)",
            color: "#fff",
            padding: "10px 20px",
            borderRadius: 20,
            fontSize: 13,
            fontFamily: "var(--font-gothic), sans-serif",
            animation: "fadeIn 0.2s ease",
            whiteSpace: "nowrap",
          }}
        >
          {shareToast}
        </div>
      )}
    </div>
  );
}
