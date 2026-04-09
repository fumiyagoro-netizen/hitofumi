"use client";

import React, { useRef, useCallback, useEffect, useMemo, useState } from "react";
import type { Section, Work, WorkMeta } from "@/types/content";
import type { Bookmark } from "@/lib/storage";
import { renderWithRuby } from "@/lib/ruby";
import { renderLineWithHighlights } from "@/lib/highlight";
import { getRelatedWorks } from "@/lib/recommend";
import { getReadWorks } from "@/lib/storage";
import BookCover from "@/components/BookCover";
import Link from "next/link";

interface Props {
  sections: Section[];
  readable: boolean;
  fontSize: number;
  work: Work;
  allWorks: WorkMeta[];
  otherWorks: WorkMeta[];
  sameAuthorWorks?: WorkMeta[];
  sameGenreWorks?: WorkMeta[];
  /** 0-1 progress ratio through the work */
  initialProgress?: number;
  onProgressChange?: (progress: number, page: number, totalPages: number) => void;
  bookmarks?: Bookmark[];
  jumpToBookmarkId?: string | null;
  onJumpComplete?: () => void;
  bookmarkMode?: boolean;
  onBookmarkTap?: (clientX: number, clientY: number) => void;
  punchlineSectionMap?: Map<string, number>;
}

export default function VerticalReader({
  sections,
  readable,
  fontSize,
  work,
  allWorks,
  otherWorks,
  sameAuthorWorks = [],
  sameGenreWorks = [],
  initialProgress,
  onProgressChange,
  bookmarks,
  jumpToBookmarkId,
  onJumpComplete,
  bookmarkMode,
  onBookmarkTap,
  punchlineSectionMap,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const pageIndicatorRef = useRef<HTMLSpanElement>(null);
  const sectionIndicatorRef = useRef<HTMLSpanElement>(null);

  // Mutable state refs for 60fps animation
  const pageRef = useRef(0);
  const textPagesRef = useRef(1);
  const pageWidthRef = useRef(0);
  const showCompletionRef = useRef(false);

  // Section-based virtualization
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const sectionIndexRef = useRef(0);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isHorizontalRef = useRef<boolean | null>(null);
  const dragXRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isTouchRef = useRef(false);
  const rafRef = useRef(0);

  const THRESHOLD = 50;

  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;

  // Compute cumulative character lengths for progress calculation
  const sectionCharInfo = useMemo(() => {
    let total = 0;
    const starts: number[] = [];
    const lengths: number[] = [];
    for (const sec of sections) {
      starts.push(total);
      const text = readable && sec.readable ? sec.readable : sec.original;
      const len = text.length;
      lengths.push(len);
      total += len;
    }
    return { starts, lengths, total };
  }, [sections, readable]);

  // Resolve initial section and page from progress ratio
  const initialResolved = useMemo(() => {
    if (!initialProgress || initialProgress <= 0) return { section: 0, ratio: 0 };
    const charPos = initialProgress * sectionCharInfo.total;
    for (let i = sections.length - 1; i >= 0; i--) {
      if (charPos >= sectionCharInfo.starts[i]) {
        const withinSection = charPos - sectionCharInfo.starts[i];
        const ratio = sectionCharInfo.lengths[i] > 0
          ? Math.min(1, withinSection / sectionCharInfo.lengths[i])
          : 0;
        return { section: i, ratio };
      }
    }
    return { section: 0, ratio: 0 };
  }, [initialProgress, sectionCharInfo, sections.length]);

  // Set initial section on mount
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!initializedRef.current && initialResolved.section > 0) {
      sectionIndexRef.current = initialResolved.section;
      setCurrentSectionIndex(initialResolved.section);
    }
    initializedRef.current = true;
  }, [initialResolved.section]);

  const recommendedWorks = useMemo(() => {
    const readWorks = getReadWorks();
    return getRelatedWorks(work.work_id, otherWorks, allWorks, readWorks, 3);
  }, [work.work_id, otherWorks, allWorks]);

  const highlightedPunchlines = useMemo(() => {
    return work.punchlines.slice(0, 3);
  }, [work.punchlines]);

  // ── Derived values ──
  // Total pages = text pages + 1 (completion) only for last section, else just text pages + 1 (section break)
  const isLastSection = () => sectionIndexRef.current >= sections.length - 1;
  const getTotalPages = () => textPagesRef.current + 1;

  // Compute overall progress
  const computeOverallProgress = useCallback((secIdx: number, pageInSection: number, textPages: number) => {
    const sectionRatio = textPages > 1 ? pageInSection / (textPages - 1) : 0;
    const charsBefore = sectionCharInfo.starts[secIdx] || 0;
    const charsInSection = sectionCharInfo.lengths[secIdx] || 0;
    const currentChars = charsBefore + sectionRatio * charsInSection;
    return sectionCharInfo.total > 0 ? Math.min(1, currentChars / sectionCharInfo.total) : 0;
  }, [sectionCharInfo]);

  // Estimated total pages across all sections (for display)
  const estimatedTotalPages = useMemo(() => {
    // Rough estimate: proportional to character count
    if (sectionCharInfo.total === 0) return 1;
    // We know the current section's actual pages, estimate others proportionally
    return sections.length; // Will be refined during reading
  }, [sections.length, sectionCharInfo.total]);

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
    const p = pageRef.current;
    const si = sectionIndexRef.current;

    // Page indicator
    if (pageIndicatorRef.current) {
      pageIndicatorRef.current.textContent = `${p + 1}`;
    }

    // Section indicator
    if (sectionIndicatorRef.current) {
      sectionIndicatorRef.current.textContent = `${si + 1} / ${sections.length}`;
    }

    // Progress bar — overall progress
    if (progressFillRef.current) {
      const progress = computeOverallProgress(si, Math.min(p, textPagesRef.current - 1), textPagesRef.current);
      progressFillRef.current.style.width = `${progress * 100}%`;
    }

    // Completion overlay
    const isComplete = p >= textPagesRef.current && isLastSection();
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
  }, [sections.length, computeOverallProgress]);

  // Navigate to a different section
  // startPage: number = exact page, "last" = last page, { ratio: 0-1 } = proportional position
  const pendingRatioRef = useRef<number | null>(null);

  const goToSection = useCallback((secIdx: number, startPage: number | "last" | { ratio: number } = 0) => {
    const clamped = Math.max(0, Math.min(sections.length - 1, secIdx));
    sectionIndexRef.current = clamped;
    if (startPage === "last") {
      pageRef.current = 99999;
      pendingRatioRef.current = null;
    } else if (typeof startPage === "object" && startPage.ratio != null) {
      // Store ratio to be resolved after measure
      pendingRatioRef.current = startPage.ratio;
      pageRef.current = 0; // temporary, will be set in measure
    } else {
      pageRef.current = startPage as number;
      pendingRatioRef.current = null;
    }
    setCurrentSectionIndex(clamped);
  }, [sections.length]);

  const setPageAndUpdate = useCallback((newPage: number, animate = true) => {
    const total = getTotalPages();

    // Section boundary: going past last page
    if (newPage >= textPagesRef.current) {
      if (isLastSection()) {
        // Show completion
        const clamped = Math.min(total - 1, newPage);
        if (clamped === pageRef.current) return;
        pageRef.current = clamped;
        updateTransform(animate);
        updateUI();
        const progress = computeOverallProgress(sectionIndexRef.current, textPagesRef.current - 1, textPagesRef.current);
        onProgressChangeRef.current?.(progress, pageRef.current, total);
        return;
      } else {
        // Advance to next section
        goToSection(sectionIndexRef.current + 1, 0);
        return;
      }
    }

    // Section boundary: going before first page
    if (newPage < 0) {
      if (sectionIndexRef.current > 0) {
        // Go to previous section's last page
        goToSection(sectionIndexRef.current - 1, "last");
        return;
      }
      return; // Already at the start
    }

    const clamped = Math.max(0, Math.min(total - 1, newPage));
    if (clamped === pageRef.current) return;
    pageRef.current = clamped;
    updateTransform(animate);
    updateUI();

    // Notify parent — overall progress
    const tp = textPagesRef.current;
    const progress = computeOverallProgress(sectionIndexRef.current, Math.min(clamped, tp - 1), tp);
    onProgressChangeRef.current?.(progress, clamped, total);
  }, [updateTransform, updateUI, goToSection, computeOverallProgress]);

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
          textPagesRef.current = newPages;

          // Restore initial progress only once
          if (!restoredRef.current) {
            if (initialResolved.section === sectionIndexRef.current && initialResolved.ratio > 0 && newPages > 1) {
              const targetPage = Math.round(initialResolved.ratio * (newPages - 1));
              pageRef.current = Math.min(targetPage, newPages - 1);
            } else if (pageRef.current >= 99999) {
              // "last" page request
              pageRef.current = newPages - 1;
            } else {
              pageRef.current = Math.min(pageRef.current, newPages - 1);
            }
            restoredRef.current = true;
          } else {
            // After section change: resolve pending ratio, last page, or clamp
            if (pendingRatioRef.current != null) {
              const targetPage = Math.round(pendingRatioRef.current * (newPages - 1));
              pageRef.current = Math.min(targetPage, newPages - 1);
              pendingRatioRef.current = null;
            } else if (pageRef.current >= 99999) {
              pageRef.current = newPages - 1;
            } else {
              pageRef.current = Math.min(pageRef.current, newPages - 1);
            }
          }

          updateTransform(false);
          updateUI();

          // Notify parent of position
          const tp = textPagesRef.current;
          const progress = computeOverallProgress(sectionIndexRef.current, Math.min(pageRef.current, tp - 1), tp);
          onProgressChangeRef.current?.(progress, pageRef.current, getTotalPages());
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
  }, [readable, fontSize, currentSectionIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Keyboard ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (showCompletionRef.current) return;
      if (e.key === "ArrowLeft") setPageAndUpdate(pageRef.current + 1);
      if (e.key === "ArrowRight") setPageAndUpdate(pageRef.current - 1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setPageAndUpdate]);

  // ── Touch / Mouse ──
  const handleStart = useCallback((x: number, y: number) => {
    // 完了画面表示中はページフリップを無効化（スクロール操作を優先）
    if (showCompletionRef.current) return;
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
      // 完了画面表示中はページフリップを無効化
      if (showCompletionRef.current) { dragXRef.current = 0; return; }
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

  const jumpToProgressRatio = useCallback(
    (ratio: number) => {
      // Convert overall ratio to section + page
      const charPos = ratio * sectionCharInfo.total;
      let targetSection = 0;
      for (let i = sections.length - 1; i >= 0; i--) {
        if (charPos >= sectionCharInfo.starts[i]) {
          targetSection = i;
          break;
        }
      }

      if (targetSection === sectionIndexRef.current) {
        // Same section — jump to proportional page
        const withinSection = charPos - sectionCharInfo.starts[targetSection];
        const sectionRatio = sectionCharInfo.lengths[targetSection] > 0
          ? withinSection / sectionCharInfo.lengths[targetSection]
          : 0;
        const targetPage = Math.round(sectionRatio * (textPagesRef.current - 1));
        setPageAndUpdate(Math.max(0, Math.min(targetPage, textPagesRef.current - 1)));
      } else {
        // Different section — use ratio-based positioning
        const withinSection = charPos - sectionCharInfo.starts[targetSection];
        const sectionRatio = sectionCharInfo.lengths[targetSection] > 0
          ? withinSection / sectionCharInfo.lengths[targetSection]
          : 0;
        goToSection(targetSection, { ratio: sectionRatio });
      }
    },
    [sectionCharInfo, sections.length, setPageAndUpdate, goToSection],
  );

  const jumpToPageFromBar = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const relX = clientX - rect.left;
      const ratio = Math.max(0, Math.min(1, 1 - relX / rect.width));
      jumpToProgressRatio(ratio);
    },
    [jumpToProgressRatio],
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

  // ── Jump to punchline (from PunchlinePanel) ──
  useEffect(() => {
    // Strip ruby annotations: 漢字（かな）→ 漢字
    const stripRuby = (text: string) =>
      text.replace(/([\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]{1,15})（[ぁ-んァ-ヶー、・]+）/g, "$1");

    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.sectionIndex != null) {
        const secIdx = detail.sectionIndex;
        // Calculate text position ratio if punchline text is provided
        let ratio: number | null = null;
        if (detail.punchlineText && sections[secIdx]) {
          const searchText = detail.punchlineText.slice(0, 30);
          // Try both readable and original text (punchline may come from either)
          const readableText = sections[secIdx].readable || "";
          const originalText = sections[secIdx].original || "";
          const currentText = readable && readableText ? readableText : originalText;

          // 1. Try current display text with ruby stripped
          const strippedCurrent = stripRuby(currentText);
          let pos = strippedCurrent.indexOf(searchText);
          if (pos >= 0) {
            ratio = pos / strippedCurrent.length;
          } else {
            // 2. Try the other text (if readable is shown, try original; vice versa)
            const altText = readable && readableText ? originalText : readableText;
            const strippedAlt = stripRuby(altText);
            pos = strippedAlt.indexOf(searchText);
            if (pos >= 0) {
              ratio = pos / strippedAlt.length;
            }
          }
        }

        if (secIdx === sectionIndexRef.current) {
          // Same section — calculate page directly from ratio
          if (ratio != null) {
            const targetPage = Math.round(ratio * (textPagesRef.current - 1));
            setPageAndUpdate(Math.max(0, Math.min(targetPage, textPagesRef.current - 1)));
          }
        } else {
          goToSection(secIdx, ratio != null ? { ratio } : 0);
        }
      } else if (typeof detail?.page === "number") {
        setPageAndUpdate(detail.page);
      }
    };
    window.addEventListener("hitofumi-jump-page", handler);
    return () => window.removeEventListener("hitofumi-jump-page", handler);
  }, [setPageAndUpdate, goToSection, sections, readable]);

  // ── Jump to bookmark ──
  useEffect(() => {
    if (!jumpToBookmarkId || !bookmarks) { onJumpComplete?.(); return; }

    const bm = bookmarks.find((b) => b.id === jumpToBookmarkId);
    if (!bm) { onJumpComplete?.(); return; }

    // First navigate to the correct section
    if (bm.sectionIndex !== sectionIndexRef.current) {
      goToSection(bm.sectionIndex, 0);
      // After section change, the element will be rendered; we need to wait for measure
      setTimeout(() => {
        const el = document.getElementById(`bookmark-${jumpToBookmarkId}`);
        if (el && innerRef.current && pageWidthRef.current) {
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
          }, 400);
        }
        onJumpComplete?.();
      }, 500);
      return;
    }

    // Same section — find and jump
    const el = document.getElementById(`bookmark-${jumpToBookmarkId}`);
    if (!el || !innerRef.current || !pageWidthRef.current) { onJumpComplete?.(); return; }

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
  }, [jumpToBookmarkId, bookmarks, onJumpComplete, setPageAndUpdate, goToSection]);

  // ── Punchline position markers on progress bar ──
  const punchlinePositions = useMemo(() => {
    if (!punchlineSectionMap || punchlineSectionMap.size === 0) return [];
    if (sectionCharInfo.total === 0) return [];

    const sectionIndices = new Set(punchlineSectionMap.values());
    return Array.from(sectionIndices).map((si) => ({
      ratio: sectionCharInfo.starts[si] / sectionCharInfo.total,
      gradient: work.gradient,
    }));
  }, [punchlineSectionMap, sectionCharInfo, work.gradient]);

  const accentColor = readable ? "var(--color-accent-green)" : "var(--color-accent)";

  // Current section to render
  const currentSection = sections[currentSectionIndex];
  const currentText = currentSection
    ? (readable && currentSection.readable ? currentSection.readable : currentSection.original)
    : "";
  const currentBookmarks = bookmarks?.filter(b => b.sectionIndex === currentSectionIndex) || [];

  return (
    <div className="flex-1 flex flex-col min-h-0 animate-fade-up" style={{ padding: "12px 16px 16px" }}>
      {/* Section + Page indicator */}
      <div className="text-center text-xs text-muted font-gothic flex items-center justify-center" style={{ marginBottom: 8, gap: 12 }}>
        {sections.length > 1 && (
          <span className="text-[10px] text-white/20">
            <span ref={sectionIndicatorRef}>{currentSectionIndex + 1} / {sections.length}</span>
            <span className="ml-1 text-white/10">章</span>
          </span>
        )}
        <span>
          <span ref={pageIndicatorRef} style={{ color: accentColor, fontWeight: 700 }}>
            {pageRef.current + 1}
          </span>
          <span className="opacity-30" style={{ margin: "0 6px" }}>/</span>
          <span>{getTotalPages()}</span>
        </span>
      </div>

      {/* Section title */}
      {sections.length > 1 && currentSection && (
        <div className="text-center font-gothic text-[10px] text-white/20 truncate" style={{ marginBottom: 6, padding: "0 20px" }}>
          {currentSection.title}
          {currentSection.punchline_ids.length > 0 && (
            <span style={{ color: work.gradient[0], opacity: 0.5, marginLeft: 6 }}>
              ✦ {currentSection.punchline_ids.length}
            </span>
          )}
        </div>
      )}

      {/* Card / reading area */}
      <div
        ref={cardRef}
        className="flex-1 min-h-0 rounded-2xl relative select-none"
        style={{
          background: "linear-gradient(145deg, rgba(35,33,30,0.95), rgba(25,24,22,0.98))",
          border: bookmarkMode
            ? "1px solid rgba(253,203,110,0.3)"
            : "1px solid rgba(255,255,255,0.06)",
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

        {/* Text content — only render current section */}
        <div
          ref={outerRef}
          style={{
            width: "100%", height: "100%", overflow: "hidden", position: "relative",
            transition: "opacity 0.3s ease",
          }}
        >
          <div
            ref={innerRef}
            key={`${readable}-${fontSize}-${currentSectionIndex}`}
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
            {currentSection && (
              <span data-section-index={currentSectionIndex}>
                {currentText.split("\n").map((line, li) => {
                  // --- 区切り線
                  if (line.trim() === "---") {
                    return (
                      <React.Fragment key={li}>
                        {li > 0 && "\n"}
                        <span style={{ display: "inline-block", height: "2em" }}>{" "}</span>
                      </React.Fragment>
                    );
                  }
                  // ## 見出し行
                  if (line.startsWith("## ")) {
                    const headingText = line.slice(3);
                    return (
                      <React.Fragment key={li}>
                        {li > 0 && "\n"}
                        <span style={{ fontSize: "1.15em", fontWeight: 700, color: "rgba(255,255,255,0.92)" }}>
                          {renderWithRuby(headingText)}
                        </span>
                        {"\n"}
                      </React.Fragment>
                    );
                  }
                  // 通常行
                  return (
                    <React.Fragment key={li}>
                      {li > 0 && "\n"}
                      {currentBookmarks.length > 0
                        ? renderLineWithHighlights(line, currentBookmarks, currentSectionIndex)
                        : renderWithRuby(line)}
                    </React.Fragment>
                  );
                })}
              </span>
            )}
          </div>
        </div>

        {/* Completion overlay */}
        <div
          data-completion
          className="absolute inset-0 flex-col items-center animate-fade-up"
          style={{ padding: "24px 20px", zIndex: 5, display: "none", overflowY: "auto" }}
        >
          {/* 読了メッセージ */}
          <div className="text-center" style={{ marginBottom: 28, paddingTop: 16 }}>
            <div
              className="inline-block font-gothic text-[12px] font-bold rounded-full"
              style={{
                padding: "6px 20px",
                background: "linear-gradient(135deg, rgba(85,239,196,0.15), rgba(0,206,201,0.15))",
                border: "1px solid rgba(85,239,196,0.25)",
                color: "#55EFC4",
                marginBottom: 16,
              }}
            >
              ✓ 読了
            </div>
            <div className="font-mincho text-lg text-text/70" style={{ marginBottom: 6 }}>
              『{work.title}』
            </div>
            <div className="font-gothic text-[13px] text-text/40 leading-relaxed">
              いい読書体験でしたか？<br />
              次のおすすめはこちらです。
            </div>
          </div>

          {/* おすすめ作品 */}
          <div className="w-full" style={{ maxWidth: 340, margin: "0 auto 20px" }}>
            <div className="font-gothic text-[12px] font-semibold text-text/35" style={{ marginBottom: 12 }}>
              次に読むならこちら
            </div>

            {/* 同じ著者の作品 */}
            {sameAuthorWorks.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div className="font-gothic text-[10px] text-text/25" style={{ marginBottom: 8 }}>
                  {work.author}の他の作品
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {sameAuthorWorks.map((w) => (
                    <Link key={w.work_id} href={`/work/${w.work_id}`} className="flex items-center rounded-xl no-underline transition-transform active:scale-[0.98]" style={{ padding: "12px 14px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", gap: 12 }}>
                      <BookCover gradient={w.gradient as [string, string]} size="sm" style={{ width: 36, height: 48 }} />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[13px] text-text/80 truncate">{w.title}</div>
                        <div className="font-gothic text-[10px] text-text/30">{w.author} · 約{w.reading_time_min}分</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* 同ジャンルの作品 */}
            {sameGenreWorks.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div className="font-gothic text-[10px] text-text/25" style={{ marginBottom: 8 }}>
                  同じジャンル（{work.genre}）の作品
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {sameGenreWorks.map((w) => (
                    <Link key={w.work_id} href={`/work/${w.work_id}`} className="flex items-center rounded-xl no-underline transition-transform active:scale-[0.98]" style={{ padding: "12px 14px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", gap: 12 }}>
                      <BookCover gradient={w.gradient as [string, string]} size="sm" style={{ width: 36, height: 48 }} />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[13px] text-text/80 truncate">{w.title}</div>
                        <div className="font-gothic text-[10px] text-text/30">{w.author} · 約{w.reading_time_min}分</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* スコアリングベースのおすすめ（上記がない場合） */}
            {sameAuthorWorks.length === 0 && sameGenreWorks.length === 0 && recommendedWorks.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div className="font-gothic text-[10px] text-text/25" style={{ marginBottom: 8 }}>
                  この作品が好きなら
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {recommendedWorks.map((w) => (
                    <Link key={w.work_id} href={`/work/${w.work_id}`} className="flex items-center rounded-xl no-underline transition-transform active:scale-[0.98]" style={{ padding: "12px 14px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", gap: 12 }}>
                      <BookCover gradient={w.gradient as [string, string]} size="sm" style={{ width: 36, height: 48 }} />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[13px] text-text/80 truncate">{w.title}</div>
                        <div className="font-gothic text-[10px] text-text/30">{w.author} · 約{w.reading_time_min}分</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* この作品のひとふみ */}
          {highlightedPunchlines.length > 0 && (
            <div className="w-full" style={{ maxWidth: 340, margin: "0 auto 20px" }}>
              <div className="font-gothic text-[12px] font-semibold text-text/35" style={{ marginBottom: 10 }}>
                この作品のひとふみ
              </div>
              <div className="flex flex-col" style={{ gap: 6 }}>
                {highlightedPunchlines.map((pl) => (
                  <Link
                    key={pl.id}
                    href={`/punchline/${pl.id}`}
                    className="rounded-xl font-mincho text-[12px] text-text/60 leading-relaxed no-underline transition-transform active:scale-[0.98]"
                    style={{
                      display: "block",
                      padding: "10px 14px",
                      background: `linear-gradient(135deg, ${work.gradient[0]}12, ${work.gradient[1]}08)`,
                      border: `1px solid ${work.gradient[0]}20`,
                    }}
                  >
                    {pl.text.length > 60 ? pl.text.slice(0, 60) + "…" : pl.text}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* ナビゲーション */}
          <div className="flex flex-col w-full" style={{ gap: 8, maxWidth: 340, margin: "0 auto 20px" }}>
            <Link
              href={`/work/${work.work_id}`}
              className="block text-center rounded-[14px] text-[13px] font-gothic no-underline transition-transform active:scale-[0.98]"
              style={{ padding: "12px 20px", color: "var(--color-accent)", background: "rgba(108,92,231,0.08)", border: "1px solid rgba(108,92,231,0.15)" }}
            >
              この作品の詳細を見る
            </Link>
            <Link
              href="/"
              className="block text-center rounded-[14px] text-[13px] font-gothic no-underline"
              style={{ padding: "12px 20px", color: "var(--color-muted)", background: "var(--color-subtle)", border: "1px solid var(--color-subtle)" }}
            >
              ← ホームに戻る
            </Link>
          </div>
        </div>

        {/* Book spine shadow */}
        <div
          className="absolute top-0 right-0 bottom-0 w-[3px] pointer-events-none"
          style={{ background: "linear-gradient(to left, rgba(0,0,0,0.2), transparent)" }}
        />

        {/* Tap hints */}
        <div className="absolute bottom-4 left-0 right-0 flex justify-between pointer-events-none px-6">
          <span className="text-[10px] text-text/[0.06] font-gothic">次へ</span>
          <span className="text-[10px] text-text/[0.06] font-gothic">前へ</span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ padding: "12px 8px 24px" }}>
        <div className="flex items-center" style={{ gap: 12 }}>
          <span className="text-[10px] text-text/20 font-gothic" style={{ minWidth: 20, textAlign: "right" }}>
            終
          </span>
          <div
            ref={progressBarRef}
            className="flex-1 rounded-full cursor-pointer"
            style={{ height: 16, background: "transparent", direction: "rtl", touchAction: "none", position: "relative" }}
            onPointerDown={onBarPointerDown}
            onPointerMove={onBarPointerMove}
            onPointerUp={onBarPointerUp}
            onPointerCancel={onBarPointerUp}
          >
            <div
              className="w-full rounded-full overflow-hidden"
              style={{ height: 2, marginTop: 7, background: "var(--color-subtle)", pointerEvents: "none" }}
            >
              <div
                ref={progressFillRef}
                className="h-full rounded-full"
                style={{
                  width: "0%",
                  background: accentColor,
                  transition: "width 0.35s ease",
                }}
              />
            </div>
            {/* Punchline position markers on progress bar */}
            {punchlinePositions.map((pp, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  right: `${pp.ratio * 100}%`,
                  top: 3,
                  width: 4,
                  height: 4,
                  borderRadius: "50%",
                  background: pp.gradient[0],
                  opacity: 0.5,
                  pointerEvents: "none",
                  transform: "translateX(50%)",
                }}
              />
            ))}
          </div>
          <span className="text-[10px] text-text/20 font-gothic" style={{ minWidth: 20 }}>
            始
          </span>
        </div>
      </div>
    </div>
  );
}
