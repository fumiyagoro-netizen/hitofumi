"use client";

import React, { useRef, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { Section, Work, WorkBrief } from "@/types/content";
import type { Bookmark } from "@/lib/storage";
import { indentedLines, indentRule } from "@/lib/paragraph";
import { renderWithRuby, stripRuby } from "@/lib/ruby";
import { renderMarkedLine, visibleMap, type LineMarks } from "@/lib/highlight";
import { charRectAt } from "@/lib/text-pick";
import { getRelatedWorks } from "@/lib/recommend";
import { getReadWorks } from "@/lib/storage";
import WorkRow from "@/components/WorkRow";
import SentenceItem from "@/components/SentenceItem";
import Link from "next/link";

interface Props {
  sections: Section[];
  readable: boolean;
  fontSize: number;
  work: Work;
  allWorks: WorkBrief[];
  otherWorks: WorkBrief[];
  sameAuthorWorks?: WorkBrief[];
  sameGenreWorks?: WorkBrief[];
  /** 0-1 progress ratio through the work */
  initialProgress?: number;
  /** 栞の位置（開いたときに一度だけ、そのページを開いて栞を見せる） */
  resumeAt?: { si: number; li: number; offset: number } | null;
  /** 「読みやすく」や向きを切りかえたとき、そのまま開いておく位置（切りかえた先の本文での位置） */
  switchAt?: { si: number; li: number; offset: number } | null;
  /** 進み具合のバーで飛んだ */
  onSeek?: () => void;
  onProgressChange?: (progress: number, page: number, totalPages: number) => void;
  bookmarks?: Bookmark[];
  jumpToBookmarkId?: string | null;
  onJumpComplete?: () => void;
  bookmarkMode?: boolean;
  /** 付箋を貼るとき: 本文の上の指・マウスの動き（ページはめくらない） */
  onBookmarkPointer?: (phase: "start" | "move" | "end" | "cancel", x: number, y: number) => void;
  /** 章ごとの一文の数 */
  punchlineCounts?: number[];
  /** 章ごとの、行ごとの印（付箋の下地と、一文へ飛ぶ先の目印） */
  sectionMarks?: LineMarks[];
  /** 下の段の右に置くボタン（付箋・一文など） */
  controls?: React.ReactNode;
}

/** 行の間隔（字の大きさの倍） */
const LINE_HEIGHT = 2.4;
/** ページをめくる動き */
const TURN_MS = 320;
const TURN_EASE = "cubic-bezier(0.22, 0.8, 0.24, 1)";
/** 章が変わるときの動き（少し流して消え、反対側から少し流れて現れる） */
const SWAP_OUT_MS = 140;
const SWAP_IN_MS = 260;
const SWAP_SHIFT = 28;

const translate = (x: number) => `translate3d(${x}px,0,0)`;

/**
 * 縦書きの本文を、行の途中で切らずにページに分ける。
 * 本文の行（ルビを除いた字の並び）の位置を測り、ページの幅に収まる行ごとに区切る。
 * 返すのは各ページの右端の位置（本文の右端からの距離）。halfLeading は行の右側の余白（どのページも同じ位置から始める）。
 */
function computePageOffsets(inner: HTMLElement, pageWidth: number, halfLeading: number): number[] {
  const right = inner.getBoundingClientRect().right;
  const bands: [number, number][] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (node.parentElement?.closest("rt") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent) continue;
    range.selectNodeContents(node);
    for (const r of Array.from(range.getClientRects())) {
      if (r.width < 0.5 || r.height < 0.5) continue;
      bands.push([right - r.right, right - r.left]);
    }
  }
  bands.sort((a, b) => a[0] - b[0]);

  // 同じ行の字の並びをまとめる
  const lines: [number, number][] = [];
  for (const b of bands) {
    const last = lines[lines.length - 1];
    if (last && b[0] < last[1] - 0.5) last[1] = Math.max(last[1], b[1]);
    else lines.push([b[0], b[1]]);
  }

  // ページの幅に収まるところまで行を入れる。次のページは、その最初の行の右の余白から
  // （前のページの最後の行は見せない）
  const offsets = [0];
  let pageStart = 0;
  let prevEnd = 0;
  for (const [s, e] of lines) {
    if (e - pageStart > pageWidth + 0.5 && s > pageStart) {
      pageStart = Math.max(pageStart, prevEnd, s - halfLeading);
      offsets.push(pageStart);
    }
    prevEnd = Math.max(prevEnd, e);
  }
  return offsets;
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
  resumeAt,
  switchAt,
  onSeek,
  onProgressChange,
  bookmarks,
  jumpToBookmarkId,
  onJumpComplete,
  bookmarkMode,
  onBookmarkPointer,
  punchlineCounts,
  sectionMarks,
  controls,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const pageIndicatorRef = useRef<HTMLSpanElement>(null);
  const pageTotalRef = useRef<HTMLSpanElement>(null);
  const sectionIndicatorRef = useRef<HTMLSpanElement>(null);

  // 動きのための値（React を通さずに書き換える）
  const pageRef = useRef(0);
  const textPagesRef = useRef(1);
  const pageWidthRef = useRef(0);
  const pageOffsetsRef = useRef<number[]>([0]);
  const showCompletionRef = useRef(false);

  // 指の動き
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isHorizontalRef = useRef<boolean | null>(null);
  const dragXRef = useRef(0);
  /** めくっている途中で触ったときの、止めた位置とページの位置の差 */
  const dragOriginRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isTouchRef = useRef(false);
  const samplesRef = useRef<{ x: number; t: number }[]>([]);
  const rafRef = useRef(0);

  // 章の入れ替え
  const swappingRef = useRef(false);
  const swapIdRef = useRef(0);
  const enterDirRef = useRef(0);
  /** 章を描いたあとに、そのページを開く要素（付箋・一文） */
  const pendingAnchorRef = useRef<string | null>(null);
  const measuredSectionRef = useRef(-1);

  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;

  // 文字数から全体の進み具合を出す
  const sectionCharInfo = useMemo(() => {
    let total = 0;
    const starts: number[] = [];
    const lengths: number[] = [];
    for (const sec of sections) {
      starts.push(total);
      const text = readable && sec.readable ? sec.readable : sec.original;
      lengths.push(text.length);
      total += text.length;
    }
    return { starts, lengths, total };
  }, [sections, readable]);

  // 保存していた位置（章と章の中の割合）
  const initialResolved = useMemo(() => {
    if (!initialProgress || initialProgress <= 0) return { section: 0, ratio: 0 };
    const charPos = initialProgress * sectionCharInfo.total;
    for (let i = sections.length - 1; i >= 0; i--) {
      if (charPos >= sectionCharInfo.starts[i]) {
        const withinSection = charPos - sectionCharInfo.starts[i];
        const ratio = sectionCharInfo.lengths[i] > 0 ? Math.min(1, withinSection / sectionCharInfo.lengths[i]) : 0;
        return { section: i, ratio };
      }
    }
    return { section: 0, ratio: 0 };
  }, [initialProgress, sectionCharInfo, sections.length]);

  // 章ごとに描く（はじめから保存していた章を開く）
  const [currentSectionIndex, setCurrentSectionIndex] = useState((switchAt ?? resumeAt)?.si ?? initialResolved.section);
  const sectionIndexRef = useRef((switchAt ?? resumeAt)?.si ?? initialResolved.section);

  // ── 栞 ──
  const resumeRef = useRef(switchAt ?? resumeAt ?? null);
  /** 横読みから切りかえて開いた（栞で開いたのではないので、栞は見せない） */
  const switchedRef = useRef(!!switchAt);
  /** 開いたときに見せる栞（本文の上の端、栞の列の上） */
  const [cue, setCue] = useState<{ left: number; key: number } | null>(null);
  const cueElRef = useRef<HTMLDivElement>(null);
  const cuePageRef = useRef<number | null>(null);
  /** 栞で開いた直後（この間に測り直しても、栞の列のページのまま。めくったら忘れる） */
  const keepRef = useRef<{ pos: { si: number; li: number; offset: number }; until: number } | null>(null);
  /** ページをめくり始めたら、栞はすっと消す（列とずれるので） */
  const dismissCue = useCallback(() => {
    cuePageRef.current = null;
    const el = cueElRef.current;
    if (!el) return;
    el.style.transition = "opacity 160ms ease-out";
    el.style.opacity = "0";
    window.setTimeout(() => setCue(null), 170);
  }, []);

  const recommendedWorks = useMemo(() => {
    const readWorks = getReadWorks();
    return getRelatedWorks(work.work_id, otherWorks, allWorks, readWorks, 3);
  }, [work.work_id, otherWorks, allWorks]);

  const highlightedPunchlines = useMemo(() => work.punchlines.slice(0, 3), [work.punchlines]);

  const isLastSection = () => sectionIndexRef.current >= sections.length - 1;
  const offsetOf = (page: number) => {
    const o = pageOffsetsRef.current;
    return o[Math.max(0, Math.min(page, o.length - 1))] ?? 0;
  };

  const computeOverallProgress = useCallback(
    (secIdx: number, pageInSection: number, textPages: number) => {
      const sectionRatio = textPages > 1 ? pageInSection / (textPages - 1) : 0;
      const charsBefore = sectionCharInfo.starts[secIdx] || 0;
      const charsInSection = sectionCharInfo.lengths[secIdx] || 0;
      const currentChars = charsBefore + sectionRatio * charsInSection;
      return sectionCharInfo.total > 0 ? Math.min(1, currentChars / sectionCharInfo.total) : 0;
    },
    [sectionCharInfo],
  );

  /** 先にページがない方へ引っぱると、重く動く */
  const resist = (dx: number) => {
    const page = pageRef.current;
    const pages = textPagesRef.current;
    if (dx > 0) {
      if (page < pages - 1) return dx;
      return isLastSection() ? dx * 0.3 : dx * 0.45;
    }
    if (page > 0) return dx;
    return sectionIndexRef.current > 0 ? dx * 0.45 : dx * 0.3;
  };

  // ── 本文を動かす ──
  const updateTransform = useCallback((animate: boolean) => {
    const inner = innerRef.current;
    if (!inner) return;
    const base = offsetOf(pageRef.current);
    const drag = isDraggingRef.current && isHorizontalRef.current ? dragOriginRef.current + resist(dragXRef.current) : 0;
    inner.style.transition = animate ? `transform ${TURN_MS}ms ${TURN_EASE}` : "none";
    inner.style.transform = translate(base + drag);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateUI = useCallback(() => {
    const p = pageRef.current;
    const si = sectionIndexRef.current;
    const pages = textPagesRef.current;

    if (pageIndicatorRef.current) pageIndicatorRef.current.textContent = `${Math.min(p, pages - 1) + 1}`;
    if (pageTotalRef.current) pageTotalRef.current.textContent = `${pages}`;
    if (sectionIndicatorRef.current) sectionIndicatorRef.current.textContent = `${si + 1} / ${sections.length}`;
    if (cuePageRef.current != null && cuePageRef.current !== p) dismissCue();

    if (progressFillRef.current) {
      const progress = computeOverallProgress(si, Math.min(p, pages - 1), pages);
      progressFillRef.current.style.width = `${progress * 100}%`;
    }

    // 読み終えた画面
    const isComplete = p >= pages && isLastSection();
    if (showCompletionRef.current !== isComplete) {
      showCompletionRef.current = isComplete;
      const outer = outerRef.current;
      const completionEl = cardRef.current?.querySelector("[data-completion]") as HTMLElement | null;
      if (outer) {
        outer.style.transition = "opacity 0.3s ease";
        outer.style.opacity = isComplete ? "0" : "1";
        outer.style.pointerEvents = isComplete ? "none" : "auto";
      }
      if (completionEl) completionEl.style.display = isComplete ? "flex" : "none";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections.length, computeOverallProgress]);

  const notifyProgress = useCallback(() => {
    const pages = textPagesRef.current;
    const progress = computeOverallProgress(sectionIndexRef.current, Math.min(pageRef.current, pages - 1), pages);
    onProgressChangeRef.current?.(progress, pageRef.current, pages + 1);
  }, [computeOverallProgress]);

  /** 新しい章を出す（測り終えたあと） */
  const reveal = useCallback(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!swappingRef.current || !outer || !inner) return;
    swappingRef.current = false;
    const dir = enterDirRef.current;
    enterDirRef.current = 0;
    const base = offsetOf(pageRef.current);
    inner.style.transition = "none";
    inner.style.transform = translate(base - dir * SWAP_SHIFT);
    void inner.offsetWidth;
    inner.style.transition = `transform ${SWAP_IN_MS}ms ${TURN_EASE}`;
    inner.style.transform = translate(base);
    if (!showCompletionRef.current) {
      outer.style.transition = `opacity ${SWAP_IN_MS}ms ease-out`;
      outer.style.opacity = "1";
    }
  }, []);

  /** 右の端が right の列がどのページにあるか */
  const pageOfRight = (right: number) => {
    const inner = innerRef.current;
    if (!inner) return 0;
    const dist = inner.getBoundingClientRect().right - right;
    const o = pageOffsetsRef.current;
    let page = 0;
    for (let i = 0; i < o.length; i++) if (o[i] <= dist + 1) page = i;
    return page;
  };
  /** 付箋・一文の要素がどのページにあるか */
  const pageOfElement = (el: Element) => pageOfRight(el.getBoundingClientRect().right);

  /** 栞の字の、画面の上の四角 */
  const resumeRect = (r: { si: number; li: number; offset: number }) => {
    const lineEl = innerRef.current?.querySelector<HTMLElement>(`[data-si="${r.si}"][data-li="${r.li}"]`);
    const sec = sections[r.si];
    if (!lineEl || !sec) return null;
    const line = (readable && sec.readable ? sec.readable : sec.original).split("\n")[r.li] ?? "";
    const map = visibleMap(line, sectionMarks?.[r.si]?.get(r.li));
    let v = map.findIndex((i) => i >= r.offset);
    if (v < 0) v = Math.max(0, map.length - 1);
    return charRectAt(lineEl, v);
  };

  const flashLater = (selector: string, delay: number) => {
    window.setTimeout(() => {
      // 行をまたぐ一文は行ごとに印があるので、全部を濃くする
      innerRef.current?.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        el.classList.remove("mark-flash");
        void el.offsetWidth;
        el.classList.add("mark-flash");
        window.setTimeout(() => el.classList.remove("mark-flash"), 1500);
      });
    }, delay);
  };

  // 章を移る: startPage は ページ番号 / "last" / { ratio }。dir は めくる向き（1: 次へ、-1: 前へ、0: 飛ぶ）
  const pendingRatioRef = useRef<number | null>(null);

  const goToSection = useCallback(
    (secIdx: number, startPage: number | "last" | { ratio: number } = 0, dir = 0, anchor: string | null = null) => {
      const clamped = Math.max(0, Math.min(sections.length - 1, secIdx));
      if (clamped === sectionIndexRef.current) return;
      keepRef.current = null;
      const prevBase = offsetOf(pageRef.current);

      sectionIndexRef.current = clamped;
      pendingAnchorRef.current = anchor;
      if (startPage === "last") {
        pageRef.current = 99999;
        pendingRatioRef.current = null;
      } else if (typeof startPage === "object") {
        pendingRatioRef.current = startPage.ratio;
        pageRef.current = 0;
      } else {
        pageRef.current = startPage;
        pendingRatioRef.current = null;
      }

      // いまの章を少し流して消してから、次の章を描く
      swappingRef.current = true;
      const swapId = ++swapIdRef.current;
      enterDirRef.current = dir;
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (outer) {
        outer.style.transition = `opacity ${SWAP_OUT_MS}ms ease-in`;
        outer.style.opacity = "0";
      }
      if (inner && dir !== 0) {
        inner.style.transition = `transform ${SWAP_OUT_MS}ms ease-in`;
        inner.style.transform = translate(prevBase + dir * SWAP_SHIFT);
      }
      window.setTimeout(() => setCurrentSectionIndex(clamped), SWAP_OUT_MS);
      // 万一測れなかったときも、必ず出す
      window.setTimeout(() => {
        if (swapIdRef.current === swapId) reveal();
      }, SWAP_OUT_MS + 900);
    },
    [sections.length, reveal],
  );

  const setPageAndUpdate = useCallback(
    (newPage: number, animate = true) => {
      keepRef.current = null;
      const pages = textPagesRef.current;

      // 章の終わりを越える
      if (newPage >= pages) {
        if (isLastSection()) {
          const clamped = Math.min(pages, newPage); // pages = 読み終えた画面
          if (clamped !== pageRef.current) {
            pageRef.current = clamped;
            updateUI();
            notifyProgress();
          }
          updateTransform(animate);
          return;
        }
        goToSection(sectionIndexRef.current + 1, 0, 1);
        return;
      }

      // 章のはじめより前へ
      if (newPage < 0) {
        if (sectionIndexRef.current > 0) {
          goToSection(sectionIndexRef.current - 1, "last", -1);
        } else {
          updateTransform(animate); // 作品のはじめ: 元の位置へ戻す
        }
        return;
      }

      const changed = newPage !== pageRef.current;
      pageRef.current = newPage;
      updateTransform(animate);
      updateUI();
      if (changed) notifyProgress();
    },
    // isLastSection は ref だけを読む
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [updateTransform, updateUI, goToSection, notifyProgress],
  );

  // ── 章・字の大きさ・読みやすく が変わったら、測り終えるまで隠す（古い位置を一瞬見せない） ──
  useLayoutEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    if (!swappingRef.current) {
      swappingRef.current = true;
      enterDirRef.current = 0;
    }
    outer.style.transition = "none";
    outer.style.opacity = "0";
  }, [readable, fontSize, currentSectionIndex]);

  // 「読みやすく」の切りかえ: 測り直したら、同じ文のあるページを開く
  useLayoutEffect(() => {
    if (switchAt && switchAt.si === sectionIndexRef.current) keepRef.current = { pos: switchAt, until: Date.now() + 4000 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readable]);

  // ── ページに分ける ──
  const restoredRef = useRef(false);

  useEffect(() => {
    const measure = () => {
      const card = cardRef.current;
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!card || !outer || !inner) return;

      // 見せる幅を、行の間隔のちょうど倍数にする（ページの端で行が切れない）
      const cs = getComputedStyle(card);
      const avail = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const pitch = fontSize * LINE_HEIGHT;
      const width = Math.max(pitch, Math.floor((avail + 1) / pitch) * pitch);
      outer.style.width = `${width}px`;
      pageWidthRef.current = width;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!innerRef.current || inner.dataset.section !== String(sectionIndexRef.current)) return;
          const prevPages = textPagesRef.current;
          const prevPage = pageRef.current;
          const sameSection = measuredSectionRef.current === sectionIndexRef.current;

          const offsets = computePageOffsets(inner, width, (fontSize * (LINE_HEIGHT - 1)) / 2);
          pageOffsetsRef.current = offsets;
          const pages = offsets.length;
          textPagesRef.current = pages;

          const anchor = pendingAnchorRef.current;
          pendingAnchorRef.current = null;
          let recue: { si: number; li: number; offset: number } | null = null;
          const anchorEl = anchor ? inner.querySelector(anchor) : null;

          if (anchorEl) {
            pageRef.current = pageOfElement(anchorEl);
            restoredRef.current = true;
          } else if (!restoredRef.current && resumeRef.current && resumeRef.current.si === sectionIndexRef.current && resumeRect(resumeRef.current)) {
            const rect = resumeRect(resumeRef.current)!;
            pageRef.current = Math.min(pageOfRight(rect.right), pages - 1);
            if (!switchedRef.current) cuePageRef.current = pageRef.current;
            keepRef.current = { pos: resumeRef.current, until: Date.now() + 4000 };
            restoredRef.current = true;
          } else if (!restoredRef.current) {
            if (initialResolved.section === sectionIndexRef.current && initialResolved.ratio > 0 && pages > 1) {
              pageRef.current = Math.min(Math.round(initialResolved.ratio * (pages - 1)), pages - 1);
            } else {
              pageRef.current = Math.min(prevPage >= 99999 ? pages - 1 : prevPage, pages - 1);
            }
            restoredRef.current = true;
          } else if (pendingRatioRef.current != null) {
            pageRef.current = Math.min(Math.round(pendingRatioRef.current * (pages - 1)), pages - 1);
          } else if (prevPage >= 99999) {
            pageRef.current = pages - 1;
          } else if (
            sameSection &&
            keepRef.current &&
            keepRef.current.until > Date.now() &&
            keepRef.current.pos.si === sectionIndexRef.current &&
            resumeRect(keepRef.current.pos)
          ) {
            // 栞で開いた直後に測り直した: 栞の列のページのまま（栞の位置も合わせ直す）
            pageRef.current = Math.min(pageOfRight(resumeRect(keepRef.current.pos)!.right), pages - 1);
            if (cuePageRef.current != null) {
              cuePageRef.current = pageRef.current;
              recue = keepRef.current.pos;
            }
          } else if (sameSection && prevPage >= prevPages && isLastSection()) {
            pageRef.current = pages; // 読み終えた画面のまま
          } else if (sameSection && prevPages > 1) {
            // 字の大きさや画面の幅が変わった: 同じあたりを開く
            pageRef.current = Math.min(Math.round((prevPage / (prevPages - 1)) * (pages - 1)), pages - 1);
          } else {
            pageRef.current = Math.min(prevPage, pages - 1);
          }
          pendingRatioRef.current = null;
          measuredSectionRef.current = sectionIndexRef.current;

          updateTransform(false);
          updateUI();
          notifyProgress();
          reveal();
          if (anchor && anchorEl) flashLater(anchor, SWAP_IN_MS);

          // 栞で開いた: 栞の列の上に、栞を一瞬垂らす
          const resume = resumeRef.current;
          resumeRef.current = null;
          if (resume && cuePageRef.current != null) {
            const r = resumeRect(resume);
            const c = card.getBoundingClientRect();
            if (r) setCue({ left: Math.round((r.left + r.right) / 2 - c.left - 7), key: Date.now() });
            else cuePageRef.current = null;
          } else if (recue) {
            const r = resumeRect(recue);
            const c = card.getBoundingClientRect();
            if (r) setCue((cur) => cur && { ...cur, left: Math.round((r.left + r.right) / 2 - c.left - 7) });
          }
        });
      });
    };

    const observer = new ResizeObserver(() => measure());
    if (cardRef.current) observer.observe(cardRef.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, [readable, fontSize, currentSectionIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── キーボード ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (swappingRef.current) return;
      if (showCompletionRef.current) {
        if (e.key === "ArrowRight") setPageAndUpdate(textPagesRef.current - 1);
        return;
      }
      if (e.key === "ArrowLeft") setPageAndUpdate(pageRef.current + 1);
      if (e.key === "ArrowRight") setPageAndUpdate(pageRef.current - 1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setPageAndUpdate]);

  // ── 指・マウス ──
  const handleStart = useCallback((x: number, y: number) => {
    if (swappingRef.current) return;
    startXRef.current = x;
    startYRef.current = y;
    isHorizontalRef.current = null;
    dragXRef.current = 0;
    dragOriginRef.current = 0;
    isDraggingRef.current = true;
    samplesRef.current = [{ x, t: performance.now() }];

    // めくっている途中なら、その場で止めて指につける
    const inner = innerRef.current;
    if (inner && !showCompletionRef.current) {
      const current = new DOMMatrixReadOnly(getComputedStyle(inner).transform).m41;
      const base = offsetOf(pageRef.current);
      if (Math.abs(current - base) > 0.5) {
        dragOriginRef.current = current - base;
        inner.style.transition = "none";
        inner.style.transform = translate(current);
      }
    }
  }, []);

  const handleMove = useCallback(
    (x: number, y: number) => {
      if (!isDraggingRef.current) return;
      const dx = x - startXRef.current;
      const dy = y - startYRef.current;

      if (isHorizontalRef.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        isHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
      }

      const now = performance.now();
      const samples = samplesRef.current;
      samples.push({ x, t: now });
      while (samples.length > 2 && now - samples[0].t > 100) samples.shift();

      if (isHorizontalRef.current && !showCompletionRef.current) {
        dragXRef.current = dx;
        cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(() => updateTransform(false));
      } else if (isHorizontalRef.current) {
        dragXRef.current = dx;
      }
    },
    [updateTransform],
  );

  const endDrag = useCallback(() => {
    isDraggingRef.current = false;
    dragXRef.current = 0;
    dragOriginRef.current = 0;
    isHorizontalRef.current = null;
  }, []);

  const handleEnd = useCallback(
    (x: number, y: number) => {
      if (!isDraggingRef.current) return;
      const dx = x - startXRef.current;
      const horizontal = isHorizontalRef.current;
      const dy = y - startYRef.current;

      // 指を離す直前の速さ（px/ms）
      const now = performance.now();
      const first = samplesRef.current[0];
      const velocity = first && now - first.t > 0 ? (x - first.x) / (now - first.t) : 0;

      // 読み終えた画面: 右へ払うと本文へ戻る（縦のスクロールとリンクはそのまま）
      if (showCompletionRef.current) {
        endDrag();
        if (horizontal && dx < -60) setPageAndUpdate(textPagesRef.current - 1);
        return;
      }

      if (horizontal) {
        const w = pageWidthRef.current || 300;
        const flick = Math.abs(velocity) > 0.3 && Math.abs(dx) > 12 && Math.sign(velocity) === Math.sign(dx);
        const far = Math.abs(dx) > Math.min(80, w * 0.2);
        endDrag();
        if (far || flick) setPageAndUpdate(pageRef.current + (dx > 0 ? 1 : -1));
        else updateTransform(true);
        return;
      }

      endDrag();
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) {
        // 左半分で次へ、右半分で前へ
        const rect = cardRef.current?.getBoundingClientRect();
        if (rect) setPageAndUpdate(pageRef.current + (x - rect.left < rect.width / 2 ? 1 : -1));
      } else {
        updateTransform(true);
      }
    },
    [setPageAndUpdate, updateTransform, endDrag],
  );

  const handleCancel = useCallback(() => {
    if (!isDraggingRef.current) return;
    endDrag();
    if (!showCompletionRef.current) updateTransform(true);
  }, [endDrag, updateTransform]);

  // ── 進み具合のバー（押す・動かすと移る） ──
  const barDraggingRef = useRef(false);
  const pendingBarRatioRef = useRef<number | null>(null);

  const locateRatio = useCallback(
    (ratio: number) => {
      const charPos = ratio * sectionCharInfo.total;
      let section = 0;
      for (let i = sections.length - 1; i >= 0; i--) {
        if (charPos >= sectionCharInfo.starts[i]) {
          section = i;
          break;
        }
      }
      const within = charPos - sectionCharInfo.starts[section];
      const sectionRatio = sectionCharInfo.lengths[section] > 0 ? within / sectionCharInfo.lengths[section] : 0;
      return { section, sectionRatio };
    },
    [sectionCharInfo, sections.length],
  );

  const jumpToProgressRatio = useCallback(
    (ratio: number) => {
      const { section, sectionRatio } = locateRatio(ratio);
      if (section === sectionIndexRef.current) {
        const target = Math.round(sectionRatio * (textPagesRef.current - 1));
        setPageAndUpdate(Math.max(0, Math.min(target, textPagesRef.current - 1)));
      } else {
        goToSection(section, { ratio: sectionRatio });
      }
    },
    [locateRatio, setPageAndUpdate, goToSection],
  );

  const ratioFromBar = (clientX: number) => {
    const bar = progressBarRef.current;
    if (!bar) return null;
    const rect = bar.getBoundingClientRect();
    return Math.max(0, Math.min(1, 1 - (clientX - rect.left) / rect.width));
  };

  const onBarPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (swappingRef.current) return;
      barDraggingRef.current = true;
      onSeek?.();
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch {}
      const ratio = ratioFromBar(e.clientX);
      if (ratio != null) jumpToProgressRatio(ratio);
    },
    [jumpToProgressRatio, onSeek],
  );

  const onBarPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!barDraggingRef.current || swappingRef.current) return;
      const ratio = ratioFromBar(e.clientX);
      if (ratio == null) return;
      // 同じ章の中はそのまま動かす。ほかの章へは指を離したときに移る
      if (locateRatio(ratio).section === sectionIndexRef.current) {
        pendingBarRatioRef.current = null;
        jumpToProgressRatio(ratio);
      } else {
        pendingBarRatioRef.current = ratio;
        if (progressFillRef.current) progressFillRef.current.style.width = `${ratio * 100}%`;
      }
    },
    [jumpToProgressRatio, locateRatio],
  );

  const onBarPointerUp = useCallback(() => {
    if (barDraggingRef.current) onSeek?.();
    barDraggingRef.current = false;
    const pending = pendingBarRatioRef.current;
    pendingBarRatioRef.current = null;
    if (pending != null) jumpToProgressRatio(pending);
  }, [jumpToProgressRatio, onSeek]);

  /** その章の、その要素があるページを開く（なければ章の中の割合で） */
  const jumpToAnchor = useCallback(
    (secIdx: number, selector: string, fallbackRatio: number | null) => {
      if (secIdx === sectionIndexRef.current) {
        const el = innerRef.current?.querySelector(selector);
        if (el) {
          setPageAndUpdate(pageOfElement(el));
          flashLater(selector, TURN_MS);
        } else if (fallbackRatio != null) {
          setPageAndUpdate(Math.round(fallbackRatio * (textPagesRef.current - 1)));
        }
        return;
      }
      goToSection(secIdx, fallbackRatio != null ? { ratio: fallbackRatio } : 0, 0, selector);
    },
    [setPageAndUpdate, goToSection],
  );

  // ── 一文へ飛ぶ（一文の一覧から） ──
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.sectionIndex != null) {
        const secIdx = detail.sectionIndex as number;
        // 目次から: 章の頭のページへ
        if (detail.head) {
          if (secIdx === sectionIndexRef.current) setPageAndUpdate(0);
          else goToSection(secIdx);
          return;
        }
        // 本文で見つからないときのために、章の中のおおよその位置
        let ratio: number | null = null;
        if (detail.punchlineText && sections[secIdx]) {
          const searchText = String(detail.punchlineText).slice(0, 30);
          const readableText = sections[secIdx].readable || "";
          const originalText = sections[secIdx].original || "";
          const currentText = readable && readableText ? readableText : originalText;
          const strippedCurrent = stripRuby(currentText);
          let pos = strippedCurrent.indexOf(searchText);
          if (pos >= 0) {
            ratio = pos / strippedCurrent.length;
          } else {
            const strippedAlt = stripRuby(readable && readableText ? originalText : readableText);
            pos = strippedAlt.indexOf(searchText);
            if (pos >= 0) ratio = pos / strippedAlt.length;
          }
        }
        const selector = detail.punchlineId ? `[data-pl="${CSS.escape(String(detail.punchlineId))}"]` : "[data-none]";
        jumpToAnchor(secIdx, selector, ratio);
      } else if (typeof detail?.page === "number") {
        setPageAndUpdate(detail.page);
      }
    };
    window.addEventListener("hitofumi-jump-page", handler);
    return () => window.removeEventListener("hitofumi-jump-page", handler);
  }, [setPageAndUpdate, goToSection, jumpToAnchor, sections, readable]);

  // ── 付箋へ飛ぶ ──
  useEffect(() => {
    if (!jumpToBookmarkId) return;
    const bm = bookmarks?.find((b) => b.id === jumpToBookmarkId);
    onJumpComplete?.();
    if (!bm) return;
    // 本文で見つからない付箋は、貼った行のあたり（行がわからなければ章の頭）へ
    const sec = sections[bm.sectionIndex];
    const lines = ((readable && sec?.readable) || sec?.original || "").split("\n").length;
    const ratio = bm.range ? Math.min(1, bm.range.startLine / lines) : 0;
    jumpToAnchor(bm.sectionIndex, `#${CSS.escape(`bookmark-${bm.id}`)}`, ratio);
  }, [jumpToBookmarkId, bookmarks, onJumpComplete, jumpToAnchor, sections, readable]);

  // ── バーの上の印: 読者が貼った付箋の位置だけ ──
  const barMarks = useMemo(() => {
    const out: number[] = [];
    if (sectionCharInfo.total === 0) return out;
    sections.forEach((sec, si) => {
      const marks = sectionMarks?.[si];
      if (!marks || marks.size === 0) return;
      const text = readable && sec.readable ? sec.readable : sec.original;
      let offset = 0;
      text.split("\n").forEach((line, li) => {
        for (const m of marks.get(li) ?? []) {
          if (m.kind === "bm") out.push((sectionCharInfo.starts[si] + offset + m.start) / sectionCharInfo.total);
        }
        offset += line.length + 1;
      });
    });
    return out;
  }, [sections, sectionMarks, readable, sectionCharInfo]);

  // 付箋を貼るときは、指の動きをページめくりに使わずに渡す（渡したら true）
  const pick = (phase: "start" | "move" | "end" | "cancel", x: number, y: number) => {
    if (!bookmarkMode || !onBookmarkPointer || showCompletionRef.current) return false;
    onBookmarkPointer(phase, x, y);
    return true;
  };

  // いまの章
  const currentSection = sections[currentSectionIndex];
  const currentText = currentSection ? (readable && currentSection.readable ? currentSection.readable : currentSection.original) : "";
  // 段落の頭を 1 字下げて出す行
  const indent = useMemo(() => indentRule(work.genre, sections.map((s) => s.original)), [work.genre, sections]);
  const currentIndents = useMemo(() => indentedLines(currentText.split("\n"), indent), [currentText, indent]);
  const currentMarks = sectionMarks?.[currentSectionIndex];
  const currentCount = punchlineCounts?.[currentSectionIndex] ?? currentSection?.punchline_ids.length ?? 0;

  const nextLists: { key: string; title: string; works: WorkBrief[] }[] = [
    ...(sameAuthorWorks.length > 0 ? [{ key: "author", title: `${work.author}のほかの作品`, works: sameAuthorWorks }] : []),
    ...(sameGenreWorks.length > 0 ? [{ key: "genre", title: `${work.genre}のほかの作品`, works: sameGenreWorks }] : []),
    ...(sameAuthorWorks.length === 0 && sameGenreWorks.length === 0 && recommendedWorks.length > 0
      ? [{ key: "rec", title: "この作品が好きなら", works: recommendedWorks }]
      : []),
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 pt-3 lg:px-8">
      {/* 章の題 */}
      {sections.length > 1 && currentSection && (
        <p className="mb-1 flex items-center justify-center gap-2 truncate px-5 text-[13px] text-mute">
          <span className="truncate font-mincho font-bold">{currentSection.title}</span>
          {currentCount > 0 && (
            <span className="shrink-0 font-bold">
              一文 <span className="num">{currentCount}</span>
            </span>
          )}
        </p>
      )}

      {/* 本文（ページ送り） */}
      <div
        ref={cardRef}
        className={`relative mx-auto min-h-0 w-full max-w-[1000px] flex-1 select-none overflow-hidden rounded-2xl transition-shadow duration-200 ${
          bookmarkMode ? "shadow-[inset_0_0_0_1.5px_var(--ink)]" : ""
        }`}
        style={{ padding: "24px 20px", touchAction: "none" }}
        onTouchStart={(e) => {
          isTouchRef.current = true;
          if (cue) dismissCue();
          const t = e.touches[0];
          if (!pick("start", t.clientX, t.clientY)) handleStart(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (!pick("move", t.clientX, t.clientY)) handleMove(t.clientX, t.clientY);
        }}
        onTouchEnd={(e) => {
          // 読み終えた画面ではリンクを押せるように、タップを止めない
          if (!showCompletionRef.current) e.preventDefault();
          const t = e.changedTouches[0];
          if (!pick("end", t.clientX, t.clientY)) handleEnd(t.clientX, t.clientY);
          isTouchRef.current = false;
        }}
        onTouchCancel={() => {
          if (!pick("cancel", 0, 0)) handleCancel();
          isTouchRef.current = false;
        }}
        onMouseDown={(e) => {
          if (isTouchRef.current) return;
          if (cue) dismissCue();
          if (!pick("start", e.clientX, e.clientY)) handleStart(e.clientX, e.clientY);
        }}
        onMouseMove={(e) => {
          if (isTouchRef.current) return;
          if (!pick("move", e.clientX, e.clientY)) handleMove(e.clientX, e.clientY);
        }}
        onMouseUp={(e) => {
          if (isTouchRef.current) return;
          if (!pick("end", e.clientX, e.clientY)) handleEnd(e.clientX, e.clientY);
        }}
        onMouseLeave={() => {
          if (isTouchRef.current) return;
          if (!pick("cancel", 0, 0)) handleCancel();
        }}
      >
        {/* 栞: 続きから開いたときに、読みかけの列の上へ一瞬だけ垂れる（本文の字には重ならない） */}
        {cue && (
          <div
            ref={cueElRef}
            aria-hidden
            className="pointer-events-none absolute top-0 z-10 overflow-hidden"
            style={{ left: cue.left, width: 14, height: 20 }}
          >
            <div key={cue.key} className="shiori-v" style={{ left: 0, top: 0, animationDelay: "160ms" }} onAnimationEnd={() => setCue(null)} />
          </div>
        )}

        {/* 本文（いまの章だけ描く）。見せる幅は行の間隔の倍数にして、まん中に置く */}
        <div
          ref={outerRef}
          className="relative mx-auto h-full overflow-hidden"
          style={{ opacity: 0 }}
        >
          <div
            ref={innerRef}
            key={`${readable}-${fontSize}-${currentSectionIndex}`}
            data-section={currentSectionIndex}
            className="vtext font-mincho font-medium text-ink"
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              bottom: 0,
              writingMode: "vertical-rl",
              textOrientation: "mixed",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              fontSize,
              lineHeight: LINE_HEIGHT,
              letterSpacing: "0.04em",
              willChange: "transform",
            }}
          >
            {currentSection && (
              <span data-section-index={currentSectionIndex}>
                {currentText.split("\n").map((line, li) => {
                  // --- 区切り（余白にする）
                  if (line.trim() === "---") {
                    return (
                      <React.Fragment key={li}>
                        {li > 0 && "\n"}
                        <span style={{ display: "inline-block", height: "2em" }}> </span>
                      </React.Fragment>
                    );
                  }
                  // ## 見出し（行の間隔は本文と同じにして、ページの区切りをそろえる）
                  if (line.startsWith("## ")) {
                    return (
                      <React.Fragment key={li}>
                        {li > 0 && "\n"}
                        <span style={{ fontSize: "1.15em", fontWeight: 700, lineHeight: LINE_HEIGHT / 1.15 }}>
                          {renderWithRuby(line.slice(3))}
                        </span>
                        {"\n"}
                      </React.Fragment>
                    );
                  }
                  return (
                    <React.Fragment key={li}>
                      {li > 0 && "\n"}
                      <span data-si={currentSectionIndex} data-li={li} style={currentIndents[li] ? { marginInlineStart: "1.04em" } : undefined}>
                        {renderMarkedLine(line, currentMarks?.get(li))}
                      </span>
                    </React.Fragment>
                  );
                })}
              </span>
            )}
          </div>
        </div>

        {/* 読み終えたら（最後のページ） */}
        <div
          data-completion
          className="absolute inset-0 flex-col bg-ground"
          style={{ padding: "8px 4px 24px", zIndex: 5, display: "none", overflowY: "auto", touchAction: "pan-y" }}
        >
          <div className="mx-auto w-full max-w-[560px]">
            <div className="border-t border-ink pt-8">
              <p className="text-[13px] text-mute">{work.partial ? "載せているのは、ここまでです" : "読み終えました"}</p>
              <p className="sentence mt-2 text-[28px] font-extrabold leading-[1.4]">『{work.title}』</p>
              <p className="mt-1 text-[14px] text-mute">{work.author}</p>
              {work.partial && (
                <a href={work.partial.url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-[14px] font-bold underline decoration-line underline-offset-[6px]">
                  続きを青空文庫で読む
                </a>
              )}
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href={`/work/${work.work_id}`} className="btn btn-solid sm:flex-1">
                作品のページへ
              </Link>
              <Link href="/" className="btn btn-line sm:flex-1">
                ホームへ
              </Link>
            </div>

            {highlightedPunchlines.length > 0 && (
              <div className="mt-12">
                <h2 className="mb-1 text-[15px] font-black">この作品の一文</h2>
                {highlightedPunchlines.map((pl) => (
                  <SentenceItem key={pl.id} punchline={pl} size="sm" />
                ))}
              </div>
            )}

            {nextLists.map((list) => (
              <div key={list.key} className="mt-12">
                <h2 className="mb-1 text-[15px] font-black">{list.title}</h2>
                {list.works.map((w) => (
                  <WorkRow key={w.work_id} work={w} />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* 左右をタップしてめくれることの案内 */}
        <div className="pointer-events-none absolute right-0 bottom-1.5 left-0 flex justify-between px-6 text-[11px] text-mute opacity-60">
          <span>次へ</span>
          <span>前へ</span>
        </div>
      </div>

      {/* 進み具合（右から左へ。動かして移動できる） */}
      <div className="mx-auto w-full max-w-[1000px] px-1 pt-2" style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom, 0px))" }}>
        <div className="flex items-center gap-3">
          <span className="min-w-[20px] text-right text-[11px] text-mute">終</span>
          <div
            ref={progressBarRef}
            className="relative h-5 flex-1 cursor-pointer"
            style={{ direction: "rtl", touchAction: "none" }}
            onPointerDown={onBarPointerDown}
            onPointerMove={onBarPointerMove}
            onPointerUp={onBarPointerUp}
            onPointerCancel={onBarPointerUp}
            aria-label="読んだところ"
          >
            <div className="pointer-events-none mt-[9px] h-[2px] w-full overflow-hidden rounded-full bg-line">
              <div ref={progressFillRef} className="h-full rounded-full bg-ink" style={{ width: "0%", transition: "width 0.3s ease" }} />
            </div>
            {/* 貼った付箋の位置 */}
            {barMarks.map((ratio, i) => (
              <span
                key={i}
                className="pointer-events-none absolute top-[3px] h-[14px] w-[3px] rounded-full bg-ink"
                style={{ right: `${ratio * 100}%`, transform: "translateX(50%)" }}
              />
            ))}
          </div>
          <span className="min-w-[20px] text-[11px] text-mute">始</span>
        </div>

        {/* 章とページ・操作 */}
        <div className="mt-2 flex min-h-11 items-center gap-1.5">
          <p className="mr-auto flex shrink-0 flex-col text-[11px] leading-[1.5] text-mute">
            {sections.length > 1 && (
              <span>
                <span ref={sectionIndicatorRef} className="num">
                  {currentSectionIndex + 1} / {sections.length}
                </span>
                <span className="ml-0.5">章</span>
              </span>
            )}
            <span className="num">
              <span ref={pageIndicatorRef} className="font-bold text-ink">
                1
              </span>
              <span className="mx-0.5">/</span>
              <span ref={pageTotalRef}>1</span>
              <span className="ml-0.5 font-gothic">ページ</span>
            </span>
          </p>
          {controls}
        </div>
      </div>
    </div>
  );
}
