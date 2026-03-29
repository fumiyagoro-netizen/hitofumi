"use client";

import React, { useRef, useCallback, useEffect, useMemo } from "react";
import type { Section, Work } from "@/types/content";
import type { Bookmark } from "@/lib/storage";
import { renderWithRuby } from "@/lib/ruby";
import { renderLineWithHighlights } from "@/lib/highlight";
import { randomShuffle } from "@/lib/shuffle";
import BookCover from "@/components/BookCover";
import Link from "next/link";

interface Props {
  sections: Section[];
  readable: boolean;
  fontSize: number;
  work: Work;
  otherWorks: Work[];
  /** 0-1 progress ratio through the work */
  initialProgress?: number;
  onProgressChange?: (progress: number, page: number, totalPages: number) => void;
  bookmarks?: Bookmark[];
  jumpToBookmarkId?: string | null;
  onJumpComplete?: () => void;
  bookmarkMode?: boolean;
  onBookmarkTap?: (clientX: number, clientY: number) => void;
}

export default function VerticalReader({
  sections,
  readable,
  fontSize,
  work,
  otherWorks,
  initialProgress,
  onProgressChange,
  bookmarks,
  jumpToBookmarkId,
  onJumpComplete,
  bookmarkMode,
  onBookmarkTap,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const pageIndicatorRef = useRef<HTMLSpanElement>(null);

  // All mutable state in refs for performance — no React state for animation
  const pageRef = useRef(0);
  const textPagesRef = useRef(1);
  const pageWidthRef = useRef(0);
  const showCompletionRef = useRef(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isHorizontalRef = useRef<boolean | null>(null);
  const dragXRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isTouchRef = useRef(false);
  const rafRef = useRef(0);

  const THRESHOLD = 50;

  // Keep fresh reference to callback to avoid stale closures in measurement effect
  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;

  const shuffledOtherWorks = useMemo(() => randomShuffle(otherWorks).slice(0, 3), [otherWorks]);

  // ── Derived values ──
  const getTotalPages = () => textPagesRef.current + 1;

  // ── Direct DOM updates (bypass React for smooth 60fps) ──
  const updateTransform = useCallback((animate: boolean) => {
    const inner = innerRef.current;
    if (!inner) return;
    const textPage = Math.min(pageRef.current, textPagesRef.current - 1);
    const base = textPage * pageWidthRef.current;
    const drag = isDraggingRef.current && isHorizontalRef.current ? dragXRef.current * 0.35 : 0;
    inner.style.transition = animate
      ? "transform 0.35s cubic-bezier(0.25, 0.46, 0.45, 0.94)"
      : "none";
    inner.style.transform = `translateX(${base + drag}px)`;
  }, []);

  const updateUI = useCallback(() => {
    const total = getTotalPages();
    const p = pageRef.current;

    // Page indicator
    if (pageIndicatorRef.current) {
      pageIndicatorRef.current.textContent = `${p + 1}`;
    }

    // Progress bar
    if (progressFillRef.current) {
      progressFillRef.current.style.width = `${((p + 1) / total) * 100}%`;
    }

    // Completion overlay
    const isComplete = p >= textPagesRef.current;
    if (showCompletionRef.current !== isComplete) {
      showCompletionRef.current = isComplete;
      const outer = outerRef.current;
      const completionEl = cardRef.current?.querySelector("[data-completion]") as HTMLElement | null;
      if (outer) {
        outer.style.opacity = isComplete ? "0" : "1";
        outer.style.pointerEvents = isComplete ? "none" : "auto";
      }
      if (completionEl) {
        completionEl.style.display = isComplete ? "flex" : "none";
      }
    }
  }, []);

  const setPageAndUpdate = useCallback((newPage: number, animate = true) => {
    const total = getTotalPages();
    const clamped = Math.max(0, Math.min(total - 1, newPage));
    if (clamped === pageRef.current) return;
    pageRef.current = clamped;
    updateTransform(animate);
    updateUI();

    // Notify parent — progress is 0-1 ratio through text pages
    const tp = textPagesRef.current;
    const maxTextPage = Math.max(1, tp - 1);
    const progress = Math.min(1, clamped / maxTextPage);
    onProgressChangeRef.current?.(progress, clamped, total);
  }, [updateTransform, updateUI]);

  // ── Measure text pages ──
  const restoredRef = useRef(false);

  useEffect(() => {
    const measure = () => {
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!outer || !inner) return;

      const w = outer.clientWidth;
      pageWidthRef.current = w;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const contentWidth = inner.offsetWidth;
          const newPages = Math.max(1, Math.ceil(contentWidth / w));
          const oldPages = textPagesRef.current;
          textPagesRef.current = newPages;

          if (restoredRef.current && oldPages > 1 && oldPages !== newPages) {
            // Proportionally adjust page on readable/fontSize change
            const prevMax = oldPages;
            const newMax = newPages;
            const ratio = pageRef.current / prevMax;
            const newPage = Math.min(Math.round(ratio * newMax), newPages - 1);
            pageRef.current = newPage;
          }

          // Restore initial progress only once
          if (!restoredRef.current && newPages > 1 && initialProgress != null && initialProgress > 0) {
            const targetPage = Math.round(initialProgress * (newPages - 1));
            pageRef.current = Math.min(targetPage, newPages - 1);
            restoredRef.current = true;
          } else if (!restoredRef.current) {
            restoredRef.current = true;
          }

          updateTransform(false);
          updateUI();

          // Notify parent of initial position
          if (restoredRef.current) {
            const tp = textPagesRef.current;
            const total = getTotalPages();
            const maxTextPage = Math.max(1, tp - 1);
            const progress = Math.min(1, pageRef.current / maxTextPage);
            onProgressChangeRef.current?.(progress, pageRef.current, total);
          }
        });
      });
    };

    measure();

    const observer = new ResizeObserver(measure);
    if (outerRef.current) observer.observe(outerRef.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, [readable, fontSize, sections]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Keyboard ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setPageAndUpdate(pageRef.current + 1);
      if (e.key === "ArrowRight") setPageAndUpdate(pageRef.current - 1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setPageAndUpdate]);

  // ── Touch / Mouse ──
  const handleStart = useCallback((x: number, y: number) => {
    startXRef.current = x;
    startYRef.current = y;
    isHorizontalRef.current = null;
    dragXRef.current = 0;
    isDraggingRef.current = true;
  }, []);

  const handleMove = useCallback((x: number, y: number) => {
    if (!isDraggingRef.current) return;
    const dx = x - startXRef.current;
    const dy = y - startYRef.current;

    if (isHorizontalRef.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      isHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
    }

    if (isHorizontalRef.current) {
      dragXRef.current = dx;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => updateTransform(false));
    }
  }, [updateTransform]);

  const handleEnd = useCallback(
    (x: number, y: number) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      const dx = dragXRef.current;
      dragXRef.current = 0;

      if (isHorizontalRef.current) {
        if (dx > THRESHOLD) {
          setPageAndUpdate(pageRef.current + 1);
        } else if (dx < -THRESHOLD) {
          setPageAndUpdate(pageRef.current - 1);
        } else {
          updateTransform(true); // snap back
        }
      } else if (Math.abs(dx) < 5) {
        if (bookmarkMode && onBookmarkTap) {
          onBookmarkTap(x, y);
        } else {
          const rect = cardRef.current?.getBoundingClientRect();
          if (rect) {
            const relX = x - rect.left;
            if (relX < rect.width / 2) {
              setPageAndUpdate(pageRef.current + 1);
            } else {
              setPageAndUpdate(pageRef.current - 1);
            }
          }
        }
      } else {
        updateTransform(true); // snap back
      }

      isHorizontalRef.current = null;
    },
    [setPageAndUpdate, updateTransform, bookmarkMode, onBookmarkTap],
  );

  // ── Interactive progress bar ──
  const barDraggingRef = useRef(false);

  const jumpToPageFromBar = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const relX = clientX - rect.left;
      const ratio = Math.max(0, Math.min(1, relX / rect.width));
      const total = getTotalPages();
      const targetPage = Math.round((1 - ratio) * (total - 1));
      setPageAndUpdate(targetPage);
    },
    [setPageAndUpdate],
  );

  const onBarPointerDown = useCallback(
    (e: React.PointerEvent) => {
      barDraggingRef.current = true;
      try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch {}
      jumpToPageFromBar(e.clientX);
    },
    [jumpToPageFromBar],
  );

  const onBarPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!barDraggingRef.current) return;
      jumpToPageFromBar(e.clientX);
    },
    [jumpToPageFromBar],
  );

  const onBarPointerUp = useCallback(() => { barDraggingRef.current = false; }, []);

  // ── Jump to bookmark ──
  useEffect(() => {
    if (!jumpToBookmarkId || !innerRef.current || !pageWidthRef.current) return;

    let el = document.getElementById(`bookmark-${jumpToBookmarkId}`);
    if (!el && bookmarks) {
      const bm = bookmarks.find((b) => b.id === jumpToBookmarkId);
      if (bm) {
        el = innerRef.current.querySelector(`[data-section-index="${bm.sectionIndex}"]`) as HTMLElement | null;
      }
    }

    if (!el) { onJumpComplete?.(); return; }

    const inner = innerRef.current;
    const saved = inner.style.transform;
    const savedT = inner.style.transition;
    inner.style.transition = "none";
    inner.style.transform = "translateX(0)";
    void inner.offsetHeight;

    const innerRect = inner.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const dist = innerRect.right - elRect.right;
    const targetPage = Math.max(0, Math.min(Math.floor(dist / pageWidthRef.current), textPagesRef.current - 1));

    inner.style.transform = saved;
    inner.style.transition = savedT;

    setPageAndUpdate(targetPage);

    setTimeout(() => {
      const flashEl = document.getElementById(`bookmark-${jumpToBookmarkId}`);
      if (flashEl) {
        flashEl.style.transition = "background 0.3s ease";
        flashEl.style.background = "rgba(253,203,110,0.5)";
        setTimeout(() => { flashEl.style.background = "rgba(253,203,110,0.18)"; }, 1200);
      }
    }, 500);

    onJumpComplete?.();
  }, [jumpToBookmarkId, bookmarks, onJumpComplete, setPageAndUpdate]);

  const accentColor = readable ? "var(--color-accent-green)" : "var(--color-accent)";
  const totalPages = getTotalPages();

  return (
    <div className="flex-1 flex flex-col min-h-0 animate-fade-up" style={{ padding: "12px 16px 16px" }}>
      {/* Page indicator */}
      <div className="text-center text-xs text-white/30 font-gothic" style={{ marginBottom: 8 }}>
        <span ref={pageIndicatorRef} style={{ color: accentColor, fontWeight: 700 }}>
          {pageRef.current + 1}
        </span>
        <span className="opacity-30" style={{ margin: "0 6px" }}>/</span>
        <span>{totalPages}</span>
      </div>

      {/* Card / reading area */}
      <div
        ref={cardRef}
        className="flex-1 min-h-0 rounded-2xl relative select-none"
        style={{
          background: "linear-gradient(145deg, rgba(35,33,30,0.95), rgba(25,24,22,0.98))",
          border: bookmarkMode ? "1px solid rgba(253,203,110,0.3)" : "1px solid rgba(255,255,255,0.06)",
          boxShadow: bookmarkMode
            ? "0 4px 24px rgba(253,203,110,0.15), inset 0 1px 0 rgba(255,255,255,0.03)"
            : "0 4px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.03)",
          padding: "24px 20px",
          touchAction: "pan-y",
          transition: "border 0.2s ease, box-shadow 0.2s ease",
          overflow: "hidden",
        }}
        onTouchStart={(e) => {
          isTouchRef.current = true;
          handleStart(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchMove={(e) => handleMove(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={(e) => {
          e.preventDefault();
          handleEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
          isTouchRef.current = false;
        }}
        onMouseDown={(e) => { if (isTouchRef.current) return; handleStart(e.clientX, e.clientY); }}
        onMouseMove={(e) => { if (isTouchRef.current) return; handleMove(e.clientX, e.clientY); }}
        onMouseUp={(e) => { if (isTouchRef.current) return; handleEnd(e.clientX, e.clientY); }}
        onMouseLeave={() => {
          if (isTouchRef.current) return;
          if (isDraggingRef.current) {
            isDraggingRef.current = false;
            dragXRef.current = 0;
            updateTransform(true);
          }
        }}
      >
        {/* Paper texture */}
        <div
          className="absolute inset-0 pointer-events-none rounded-2xl"
          style={{ background: "radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.02), transparent 70%)" }}
        />

        {/* Text content */}
        <div
          ref={outerRef}
          style={{
            width: "100%", height: "100%", overflow: "hidden", position: "relative",
            transition: "opacity 0.3s ease",
          }}
        >
          <div
            ref={innerRef}
            key={`${readable}-${fontSize}`}
            style={{
              position: "absolute", right: 0, top: 0, bottom: 0,
              writingMode: "vertical-rl", textOrientation: "mixed",
              whiteSpace: "pre-wrap",
              fontFamily: "var(--font-mincho), 'Shippori Mincho', serif",
              fontSize, lineHeight: 2.4,
              color: "rgba(255,255,255,0.78)",
              willChange: "transform",
            }}
          >
            {sections.map((sec, si) => {
              const text = readable ? sec.readable : sec.original;
              return (
                <React.Fragment key={sec.section_id}>
                  {si > 0 && "\n\n\n"}
                  <span data-section-index={si}>
                    {text.split("\n").map((line, li) => (
                      <React.Fragment key={li}>
                        {li > 0 && "\n"}
                        {bookmarks && bookmarks.length > 0
                          ? renderLineWithHighlights(line, bookmarks, si)
                          : renderWithRuby(line)}
                      </React.Fragment>
                    ))}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Completion overlay */}
        <div
          data-completion
          className="absolute inset-0 flex-col items-center justify-center animate-fade-up"
          style={{ padding: "32px 24px", zIndex: 5, display: "none" }}
        >
          <div className="text-center" style={{ marginBottom: 28 }}>
            <div className="text-[11px] font-gothic tracking-[0.2em] text-white/20" style={{ marginBottom: 8 }}>
              ― 読了 ―
            </div>
            <div className="font-mincho text-lg text-white/60">『{work.title}』</div>
          </div>

          <div className="flex flex-col w-full" style={{ gap: 10, maxWidth: 320, marginBottom: 24, margin: "0 auto 24px" }}>
            <Link
              href={`/work/${work.work_id}`}
              className="block text-center rounded-[14px] text-[13px] font-gothic no-underline"
              style={{ padding: "14px 20px", color: "var(--color-accent)", background: "rgba(108,92,231,0.08)", border: "1px solid rgba(108,92,231,0.15)" }}
            >
              この作品のひとふみを見る
            </Link>
            <Link
              href="/"
              className="block text-center rounded-[14px] text-[13px] font-gothic no-underline"
              style={{ padding: "14px 20px", color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
            >
              ← ホームに戻る
            </Link>
          </div>

          {shuffledOtherWorks.length > 0 && (
            <div className="w-full" style={{ maxWidth: 320, margin: "0 auto" }}>
              <div className="font-gothic text-[12px] text-white/30" style={{ marginBottom: 10 }}>他の作品を読む</div>
              <div className="flex flex-col" style={{ gap: 8 }}>
                {shuffledOtherWorks.map((w) => (
                  <Link
                    key={w.work_id}
                    href={`/work/${w.work_id}`}
                    className="flex items-center rounded-xl no-underline"
                    style={{ padding: "12px 14px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.04)", gap: 12 }}
                  >
                    <BookCover gradient={w.gradient as [string, string]} size="sm" style={{ width: 36, height: 48 }} />
                    <div className="flex-1 min-w-0">
                      <div className="font-mincho text-[13px] text-white/80 truncate">{w.title}</div>
                      <div className="font-gothic text-[10px] text-white/30">{w.author}</div>
                    </div>
                    <div className="font-gothic text-[10px] text-white/20 shrink-0">約{w.reading_time_min}分</div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Book spine shadow */}
        <div
          className="absolute top-0 right-0 bottom-0 w-[3px] pointer-events-none"
          style={{ background: "linear-gradient(to left, rgba(0,0,0,0.2), transparent)" }}
        />

        {/* Tap hints */}
        <div className="absolute bottom-4 left-0 right-0 flex justify-between pointer-events-none px-6">
          <span className="text-[10px] text-white/[0.06] font-gothic">次へ</span>
          <span className="text-[10px] text-white/[0.06] font-gothic">前へ</span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ padding: "12px 8px 0" }}>
        <div className="flex items-center" style={{ gap: 12 }}>
          <span className="text-[10px] text-white/20 font-gothic" style={{ minWidth: 20, textAlign: "right" }}>
            {totalPages}
          </span>
          <div
            ref={progressBarRef}
            className="flex-1 rounded-full overflow-hidden cursor-pointer"
            style={{ height: 16, background: "transparent", direction: "rtl", touchAction: "none" }}
            onPointerDown={onBarPointerDown}
            onPointerMove={onBarPointerMove}
            onPointerUp={onBarPointerUp}
            onPointerCancel={onBarPointerUp}
          >
            <div
              className="w-full rounded-full overflow-hidden"
              style={{ height: 2, marginTop: 7, background: "rgba(255,255,255,0.06)", pointerEvents: "none" }}
            >
              <div
                ref={progressFillRef}
                className="h-full rounded-full"
                style={{
                  width: `${((pageRef.current + 1) / totalPages) * 100}%`,
                  background: accentColor,
                  transition: "width 0.35s ease",
                }}
              />
            </div>
          </div>
          <span className="text-[10px] text-white/20 font-gothic" style={{ minWidth: 20 }}>
            {pageRef.current + 1}
          </span>
        </div>
      </div>
    </div>
  );
}
