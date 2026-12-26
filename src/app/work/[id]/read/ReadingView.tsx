"use client";

import { useState, useMemo, useEffect, useLayoutEffect, useCallback, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Work, WorkBrief } from "@/types/content";
import BackButton from "@/components/BackButton";
import ThemeToggle from "@/components/ThemeToggle";
import Icon from "@/components/Icon";
import WorkRow from "@/components/WorkRow";
import VerticalReader from "@/components/VerticalReader";
import BookmarkPanel from "@/components/BookmarkPanel";
import PunchlinePanel from "@/components/PunchlinePanel";
import TocPanel, { isNumberTitle } from "@/components/TocPanel";
import { blankLinesMatter } from "@/lib/blank-lines";
import { indentedLines, indentRule } from "@/lib/paragraph";
import { renderWithRuby } from "@/lib/ruby";
import { computeBookmarkMarks, computeWorkMarks, mergeMarks, rehomeBookmarks, renderMarkedLine, visibleMap, type TextKind } from "@/lib/highlight";
import { useBookmarkPicker, type PickedRange } from "@/components/useBookmarkPicker";
import { randomShuffle } from "@/lib/shuffle";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";
import {
  getWorkProgress as getWorkProgressDirect,
  saveReadingProgress as saveProgressDirect,
  getShiori,
  saveShiori,
  removeShiori,
} from "@/lib/storage";
import { contextOf, type PassageContext } from "@/lib/passage";
import { excerptAt, firstTextAt, leadAt, locateShiori, orderOf, shioriRect, type ShioriPos } from "@/lib/shiori";
import type { PickPoint } from "@/lib/text-pick";

/** 栞を挟む候補（画面のいちばん上の字） */
type Candidate = ShioriPos & { kind: TextKind; excerpt: string; lead: string; context: PassageContext; atStart: boolean; ratio: number };

interface Props {
  work: Work;
  allWorks: WorkBrief[];
  otherWorks: WorkBrief[];
  sameAuthorWorks: WorkBrief[];
  sameGenreWorks: WorkBrief[];
}

/** 本文の字の大きさ（px）。端末に覚えておく */
const FONT_MIN = 14;
const FONT_MAX = 26;
const FONT_STEP = 2;
const FONT_DEFAULT = 18;
const FONT_STORAGE_KEY = "hitofumi:reader-font-size";

const subscribeNothing = () => () => {};

export default function ReadingView({ work, allWorks, otherWorks, sameAuthorWorks, sameGenreWorks }: Props) {
  const { addReadWork, saveReadingProgress, getWorkBookmarks, addBookmark, updateBookmarkNote, removeBookmark } = useUserData();

  /**
   * 最初に開いたページか（サーバーが書いた本文を、そのまま引き継ぐ）。
   * 初めての人と検索エンジンには、最初から本文が見える。栞や縦読みの設定がある人には、
   * その設定を当てるまで本文を隠す（layout のスクリプトが付ける <html data-resuming> と globals.css）。
   */
  const fromServer = useSyncExternalStore(subscribeNothing, () => false, () => true);

  // ── Client-only mount: read localStorage AFTER hydration ──
  const [mounted, setMounted] = useState(false);
  const [direction, setDirection] = useState<"horizontal" | "vertical">("horizontal");
  const [readable, setReadable] = useState(false);
  const [fontSize, setFontSize] = useState(FONT_DEFAULT);
  const progressRef = useRef<number>(0);

  // ── 栞 ──
  /** 横読みで、開いたときに一度だけ開く位置 */
  const resumeRef = useRef<ShioriPos | null>(null);
  /** 「読みやすく」の切りかえで開き直すとき（栞ではないので、栞は見せない） */
  const switchedRef = useRef(false);
  /** 縦読みで、開いたときに一度だけ開く位置 */
  const [vResume, setVResume] = useState<ShioriPos | null>(null);
  /** 「読みやすく」や向きを切りかえたあと、縦読みで開いておく位置 */
  const [vSwitch, setVSwitch] = useState<ShioriPos | null>(null);
  /** 栞を挟む候補（画面のいちばん上の字）。読む画面を離れたときに、条件に合えば栞にする */
  const candidateRef = useRef<Candidate | null>(null);
  /** 読み終えた画面まで来た */
  const finishedRef = useRef(false);
  /** 一覧やバーで飛んだ（飛んだ先で読み進めるまで、栞は動かさない） */
  const jumpRef = useRef<{
    at: number;
    baseY: number | null;
    /** 飛ぶ前に読んでいたところ（何度か飛んでも、最初に飛ぶ前のところ） */
    fromRatio: number;
    fromCand: Candidate | null;
  } | null>(null);
  const vAtStartRef = useRef(false);
  const lastVProgressRef = useRef(-1);
  const capTimerRef = useRef<number | undefined>(undefined);
  const captureTopRef = useRef<() => void>(() => {});
  const persistShioriRef = useRef<() => void>(() => {});
  /** 一覧やバーで飛んだ */
  const markJump = useCallback(() => {
    const prev = jumpRef.current;
    jumpRef.current = {
      at: Date.now(),
      baseY: null,
      fromRatio: prev ? prev.fromRatio : progressRef.current,
      fromCand: prev ? prev.fromCand : candidateRef.current,
    };
  }, []);
  /** 横読みで開いたときに見せる栞（本文の右の端） */
  const [hCue, setHCue] = useState<{ top: number; left: number; width: number; inset: number; key: number } | null>(null);
  const fromStartRef = useRef<{ id: string; v: boolean } | null>(null);

  useEffect(() => {
    // 作品ページの「はじめから読む」: 栞を外して、最初から（開発中に二度呼ばれても、一度目に読んだことを覚えておく）
    if (fromStartRef.current?.id !== work.work_id) {
      fromStartRef.current = { id: work.work_id, v: false };
      try {
        const q = new URLSearchParams(window.location.search);
        if (q.get("from") === "start") {
          fromStartRef.current.v = true;
          window.history.replaceState(window.history.state, "", window.location.pathname);
        }
      } catch {}
    }
    const fromStart = fromStartRef.current.v;
    setVSwitch(null);
    if (fromStart) removeShiori(work.work_id);
    const shiori = fromStart ? undefined : getShiori(work.work_id);

    const saved = getWorkProgressDirect(work.work_id);
    if (saved && fromStart) {
      setDirection(saved.direction === "vertical" ? "vertical" : "horizontal");
      progressRef.current = 0;
    } else if (saved) {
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
    // 栞を挟んだときと同じ本文で開き、その位置を探す
    if (shiori) {
      const useReadable = shiori.text === "readable" && work.sections.some((sec) => !!sec.readable);
      if (useReadable) setReadable(true);
      const kinds = work.sections.map((sec): TextKind => (useReadable && sec.readable ? "readable" : "original"));
      const lines = work.sections.map((sec, i) => (kinds[i] === "readable" && sec.readable ? sec.readable : sec.original).split("\n"));
      const target = locateShiori(shiori, kinds, lines, work.sections.map((sec) => sec.readable_split));
      resumeRef.current = target;
      setVResume(target);
    }
    try {
      const savedSize = Number(localStorage.getItem(FONT_STORAGE_KEY));
      if (savedSize >= FONT_MIN && savedSize <= FONT_MAX) setFontSize(savedSize);
    } catch {}
    setMounted(true);
    // 作品が変わったときだけ（work.sections は作品ごとに同じ）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [work.work_id]);

  const changeFontSize = useCallback((delta: number) => {
    setFontSize((s) => {
      const next = Math.min(FONT_MAX, Math.max(FONT_MIN, s + delta));
      try {
        localStorage.setItem(FONT_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  }, []);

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
      // 栞: 飛んだあとにページをめくったら、読み進めている（測り直しだけで位置が同じなら、めくっていない）
      vAtStartRef.current = progress <= 0;
      const j = jumpRef.current;
      if (j && Date.now() - j.at > 1200 && progress !== lastVProgressRef.current) jumpRef.current = null;
      lastVProgressRef.current = progress;
      window.clearTimeout(capTimerRef.current);
      capTimerRef.current = window.setTimeout(() => captureTopRef.current(), 700);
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

  // 下の帯の「読んだところ」（React を通さずに書き換える）
  const hProgressRef = useRef<HTMLDivElement>(null);
  const hPercentRef = useRef<HTMLSpanElement>(null);
  const paintHorizontalProgress = useCallback((ratio: number) => {
    const r = Math.max(0, Math.min(1, ratio));
    if (hProgressRef.current) hProgressRef.current.style.width = `${r * 100}%`;
    if (hPercentRef.current) hPercentRef.current.textContent = String(Math.round(r * 100));
  }, []);

  const handleHorizontalScroll = useCallback(() => {
    // 別の画面へ移ったときの「いちばん上へ」のスクロールは、読んだところにしない
    if (!horizontalRef.current?.isConnected) return;
    const docEl = document.documentElement;
    const scrollable = docEl.scrollHeight - docEl.clientHeight;
    if (scrollable > 0) {
      progressRef.current = window.scrollY / scrollable;
    }
    paintHorizontalProgress(progressRef.current);
    // Track confirmed position and timing
    confirmedRatioRef.current = progressRef.current;
    lastScrollTimeRef.current = Date.now();

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(saveHorizontalProgress, 500);

    // 栞: 止まったところの、画面のいちばん上の字を候補にする
    window.clearTimeout(capTimerRef.current);
    capTimerRef.current = window.setTimeout(() => {
      // 飛んだ先から 1 画面ほど読み進めたら、飛んだことは忘れる
      const j = jumpRef.current;
      if (j) {
        if (j.baseY == null) j.baseY = window.scrollY;
        else if (Math.abs(window.scrollY - j.baseY) > window.innerHeight * 0.8) jumpRef.current = null;
      }
      captureTopRef.current();
    }, 300);
  }, [saveHorizontalProgress, paintHorizontalProgress]);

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
  const readyRef = useRef(false);
  useEffect(() => {
    if (mounted) readyRef.current = true;
  }, [mounted]);

  // Save progress on page leave & restore on return
  // PWAs don't always fire beforeunload, so we use multiple events.
  // iOS issue: momentum scroll continues after app switch, causing
  // the page to jump forward. We detect this and restore position.
  useEffect(() => {
    // Position saved when app went to background
    let savedRatioOnHide: number | null = null;

    const flush = () => {
      // 保存していた向き・位置を読み終える前には書かない（開発中の二度呼びで、縦読みが横読みに戻っていた）
      if (!readyRef.current) return;
      if (directionRef.current === "horizontal") flushHorizontalSave();
      captureTopRef.current();
      persistShioriRef.current();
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
    let cancelled = false;
    // 開いた位置を「正しい位置」として覚える。スクロールの知らせが届く前にほかのアプリへ移ると、
    // 戻ったときに「流れた」と取り違えて、本文の頭へ戻してしまうため
    const settle = () => {
      const docEl = document.documentElement;
      const scrollable = docEl.scrollHeight - docEl.clientHeight;
      if (scrollable > 0) confirmedRatioRef.current = window.scrollY / scrollable;
    };
    const restoreRatio = () => {
      if (cancelled || progressRef.current <= 0) return;
      const docEl = document.documentElement;
      const scrollable = docEl.scrollHeight - docEl.clientHeight;
      window.scrollTo(0, progressRef.current * scrollable);
      settle();
    };
    // 栞の行を画面の上へ出して、その行の右の端に栞を一瞬挟む
    const openAtShiori = (t: ShioriPos, showCue: boolean) => {
      const main = horizontalRef.current;
      const line = sectionLines[t.si]?.[t.li];
      if (!main || line == null) return false;
      const ranges = workMarks.marks[t.si]?.get(t.li);
      const found = shioriRect(main, t, line, ranges);
      if (!found) return false;
      const head = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      window.scrollTo(0, Math.max(0, found.rect.top + window.scrollY - head - 28));
      settle();
      if (!showCue) return true;
      requestAnimationFrame(() => {
        const again = shioriRect(main, t, line, ranges);
        if (cancelled || !again) return;
        // 本文の右から画面の右の端まで。栞は画面の右の端から差しこまれ、本文の右の余白に止まる
        const lr = again.lineEl.getBoundingClientRect();
        const width = document.documentElement.clientWidth - lr.right;
        if (width < 20) return;
        setHCue({
          top: again.rect.top + window.scrollY + again.rect.height / 2 - 7,
          left: lr.right + window.scrollX,
          width,
          inset: width > 48 ? 12 : Math.max(0, width - 24),
          key: Date.now(),
        });
      });
      return true;
    };
    // Use a small timeout to ensure DOM is fully rendered with content
    const timer = setTimeout(() => {
      paintHorizontalProgress(progressRef.current);
      const target = resumeRef.current;
      const showCue = !switchedRef.current;
      resumeRef.current = null;
      switchedRef.current = false;
      if (!target) return restoreRatio();
      // 字の形が決まってから測る
      const go = () => {
        if (!cancelled && !openAtShiori(target, showCue)) restoreRatio();
      };
      if (document.fonts?.ready) document.fonts.ready.then(go, go);
      else go();
    }, 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // sectionLines・workMarks は開いたときのものを使う（付箋を貼っても開き直さない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, direction, readable, paintHorizontalProgress]);

  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showPunchlines, setShowPunchlines] = useState(false);
  /** 開いている目次の「いまここ」の章（閉じているときは null） */
  const [tocAt, setTocAt] = useState<number | null>(null);

  // ── 付箋: 「付箋を貼る」を押してから、文をタップするか、なぞって貼る ──
  const [bookmarkMode, setBookmarkMode] = useState(false);
  /** 貼ったばかりの付箋（下に「メモを書く・取り消す」を出す） */
  const [pasted, setPasted] = useState<{ id: string; excerpt: string } | null>(null);
  /** メモを書いている付箋 */
  const [memoFor, setMemoFor] = useState<{ id: string; excerpt: string } | null>(null);
  const [bookmarkNote, setBookmarkNote] = useState("");
  const [shareToast, setShareToast] = useState<string | null>(null);

  // メモを保存する
  const handleSaveMemo = useCallback(() => {
    if (!memoFor) return;
    updateBookmarkNote(memoFor.id, bookmarkNote.trim());
    setMemoFor(null);
  }, [memoFor, bookmarkNote, updateBookmarkNote]);

  // 付箋の文をシェアする
  const handleShareExcerpt = useCallback(async () => {
    if (!memoFor) return;
    const url = typeof window !== "undefined"
      ? `${window.location.origin}/work/${work.work_id}`
      : "";
    const text = `「${memoFor.excerpt}」\n── ${work.author}『${work.title}』\n\n#ひとふみ #文学`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ text, url });
        return;
      } catch {
        // User cancelled or not supported
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShareToast("コピーしました");
      setTimeout(() => setShareToast(null), 2000);
    } catch {
      setShareToast("コピーできませんでした");
      setTimeout(() => setShareToast(null), 2000);
    }
  }, [memoFor, work]);

  const [jumpToBookmarkId, setJumpToBookmarkId] = useState<string | null>(null);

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

  // ── 本文の印（付箋の下地と、一文へ飛ぶ先の目印）──
  const sectionTexts = useMemo(
    () => sections.map((s) => (readable && s.readable ? s.readable : s.original)),
    [sections, readable],
  );
  const sectionKinds = useMemo<TextKind[]>(
    () => sections.map((s) => (readable && s.readable ? "readable" : "original")),
    [sections, readable],
  );
  // 一文の印（原文では読みやすく版と突き合わせるので重め）と付箋の印は別に求めて重ねる
  const punchlineMarks = useMemo(
    () =>
      computeWorkMarks(
        sectionTexts,
        work.punchlines,
        readable ? undefined : sections.map((s) => s.readable),
        sections.map((s) => s.readable_split),
      ),
    [sectionTexts, work.punchlines, readable, sections],
  );
  // 貼ったあとで本文を直していたら、いまの本文での置き場所に直した付箋
  const workBookmarks = useMemo(
    () => rehomeBookmarks(getWorkBookmarks(work.work_id), sectionTexts, sectionKinds, sections.map((sec) => sec.readable_split)),
    [getWorkBookmarks, work.work_id, sectionTexts, sectionKinds, sections],
  );
  const bookmarkMarks = useMemo(
    () => computeBookmarkMarks(sectionTexts, sectionKinds, workBookmarks),
    [sectionTexts, sectionKinds, workBookmarks],
  );
  /** 本文の中に置けた付箋（置けなかったものは、一覧でそのことを伝える） */
  const placedBookmarkIds = useMemo(() => {
    const ids = new Set<string>();
    for (const m of bookmarkMarks) for (const ranges of m.values()) for (const r of ranges) ids.add(r.id);
    return ids;
  }, [bookmarkMarks]);
  const workMarks = useMemo(
    () => ({
      marks: mergeMarks(punchlineMarks.marks, bookmarkMarks),
      punchlineSection: punchlineMarks.punchlineSection,
    }),
    [punchlineMarks, bookmarkMarks],
  );
  // ── 付箋を貼る範囲を選ぶ（タップでその一文、なぞるとなぞった字だけ）──
  const sectionLines = useMemo(() => sectionTexts.map((t) => t.split("\n")), [sectionTexts]);
  // 詩の連の切れ目など、空行を余白として見せる章
  const sectionGaps = useMemo(() => sectionTexts.map(blankLinesMatter), [sectionTexts]);
  // 段落の頭を 1 字下げて出す行
  const sectionIndents = useMemo(() => {
    const rule = indentRule(work.genre, sections.map((s) => s.original));
    return sectionLines.map((lines) => indentedLines(lines, rule));
  }, [work.genre, sections, sectionLines]);
  const getPickLines = useCallback((si: number) => sectionLines[si], [sectionLines]);
  const getPickRanges = useCallback((si: number, li: number) => workMarks.marks[si]?.get(li), [workMarks]);
  const pastedTimerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pastedTimerRef.current), []);
  const handlePick = useCallback(
    (p: PickedRange) => {
      const bm = addBookmark({
        workId: work.work_id,
        sectionIndex: p.sectionIndex,
        charOffset: p.start,
        excerpt: p.excerpt,
        note: "",
        range: { text: sectionKinds[p.sectionIndex], startLine: p.startLine, start: p.start, endLine: p.endLine, end: p.end },
        context: contextOf(sectionLines[p.sectionIndex], p.startLine, p.start, p.endLine, p.end),
      });
      if (!bm) return;
      if (navigator.vibrate) navigator.vibrate(20);
      setBookmarkMode(false);
      setPasted({ id: bm.id, excerpt: bm.excerpt });
      window.clearTimeout(pastedTimerRef.current);
      pastedTimerRef.current = window.setTimeout(() => setPasted(null), 6000);
    },
    [addBookmark, work.work_id, sectionKinds, sectionLines],
  );
  const picker = useBookmarkPicker({ getLines: getPickLines, getRanges: getPickRanges, onPick: handlePick });
  // 貼ったばかりの付箋を取り消して、選び直せるようにする
  const undoPaste = () => {
    if (!pasted) return;
    removeBookmark(pasted.id);
    setPasted(null);
    setBookmarkMode(true);
  };

  // 一文がある章: 本文の中で見つかればその章、見つからなければデータの割り当て
  const punchlineLocation = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of work.punchlines) {
      const si = workMarks.punchlineSection.get(p.id) ?? punchlineSectionMap.get(p.id);
      if (si != null) map.set(p.id, si);
    }
    return map;
  }, [work.punchlines, workMarks, punchlineSectionMap]);
  const punchlineCountBySection = useMemo(() => {
    const counts = sections.map(() => 0);
    for (const si of punchlineLocation.values()) counts[si]++;
    return counts;
  }, [sections, punchlineLocation]);

  // ── 栞: 画面のいちばん上の字を測る・離れるときに挟む ──
  const linesByKind = useMemo(
    () => ({
      readable: sections.map((sec) => (sec.readable || sec.original).split("\n")),
      original: sections.map((sec) => sec.original.split("\n")),
    }),
    [sections],
  );
  const totalChars = useMemo(() => sections.reduce((n, sec) => n + sec.original.length, 0), [sections]);

  const captureTop = useCallback((): Candidate | null => {
    let p: PickPoint | null = null;
    let atStart = false;
    if (directionRef.current === "horizontal") {
      const main = horizontalRef.current;
      if (!main) return null;
      // 読み終えた画面まで来た
      const end = main.querySelector("[data-reader-end]")?.getBoundingClientRect();
      finishedRef.current = !!end && end.top < window.innerHeight * 0.6;
      if (finishedRef.current) return null;
      const head = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const first = main.querySelector<HTMLElement>("p[data-li]");
      if (!first) return null;
      // 本文の左の端を、上から順に見る（上の帯に隠れた行は除く）
      const x = first.getBoundingClientRect().left + 3;
      const pts: [number, number][] = [];
      for (let y = head + 6; y < head + 260; y += 8) pts.push([x, y]);
      p = firstTextAt(pts, (r) => r.top >= head - 2);
      atStart = window.scrollY < window.innerHeight * 0.6;
    } else {
      const vtext = document.querySelector<HTMLElement>(".vtext");
      const outer = vtext?.parentElement;
      if (!vtext || !outer) return null;
      finishedRef.current = document.querySelector<HTMLElement>("[data-completion]")?.style.display === "flex";
      if (finishedRef.current) return null;
      // ページのいちばん右の列から、上から順に見る（見出しや空きの列なら次の列）
      const o = outer.getBoundingClientRect();
      const pitch = parseFloat(getComputedStyle(vtext).lineHeight) || fontSize * 2.4;
      const pts: [number, number][] = [];
      for (let c = 0; c < 4; c++) for (let y = o.top + 8; y < o.top + 180; y += 12) pts.push([o.right - pitch * (c + 0.5), y]);
      p = firstTextAt(pts, (r) => r.right <= o.right + 2 && r.left >= o.left - 2);
      atStart = vAtStartRef.current;
    }
    if (!p) return null;
    const line = sectionLines[p.si]?.[p.li];
    if (line == null) return null;
    const offset = visibleMap(line, workMarks.marks[p.si]?.get(p.li))[p.v] ?? 0;
    candidateRef.current = {
      si: p.si,
      li: p.li,
      offset,
      kind: sectionKinds[p.si],
      excerpt: excerptAt(line, offset),
      lead: leadAt(line, offset),
      context: contextOf(sectionLines[p.si], p.li, offset, p.li, offset),
      atStart,
      ratio: progressRef.current,
    };
    return candidateRef.current;
  }, [sectionLines, sectionKinds, workMarks, fontSize]);

  /** 画面のいちばん上の文は、切りかえた先の本文のどこか（％で合わせると、長い作品では何画面もずれる） */
  const spotIn = useCallback(
    (useReadable: boolean): ShioriPos | null => {
      const c = captureTop();
      if (!c || c.atStart) return null;
      const kinds = sections.map((sec): TextKind => (useReadable && sec.readable ? "readable" : "original"));
      return locateShiori(
        { workId: work.work_id, text: c.kind, sectionIndex: c.si, line: c.li, offset: c.offset, excerpt: c.excerpt, lead: c.lead, context: c.context, ratio: c.ratio, updatedAt: 0 },
        kinds,
        linesByKind[useReadable ? "readable" : "original"],
      );
    },
    [captureTop, sections, linesByKind, work.work_id],
  );
  /** 切りかえたあと、そこを開く */
  const keepSpot = useCallback((target: ShioriPos | null, dir: "horizontal" | "vertical") => {
    // 飛んだ先で切りかえたときの動きは、読み進めたことにしない（栞は飛ぶ前のところのまま）
    if (jumpRef.current) {
      jumpRef.current.baseY = null;
      jumpRef.current.at = Date.now();
    }
    setHCue(null);
    const horizontal = dir === "horizontal";
    resumeRef.current = horizontal ? target : null;
    switchedRef.current = horizontal && !!target;
    setVSwitch(horizontal ? null : target);
  }, []);

  /** 「読みやすく」の切りかえ */
  const handleReadableSwitch = useCallback(() => {
    keepSpot(spotIn(!readable), directionRef.current);
    setReadable(!readable);
  }, [readable, spotIn, keepSpot]);

  /** 横読みと縦読みの切りかえ: 画面のいちばん上の文と同じ所を開く */
  const handleDirectionSwitch = useCallback((newDir: "horizontal" | "vertical") => {
    if (newDir === direction) return;
    const target = spotIn(readable);
    setVResume(null);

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

    keepSpot(target, newDir);
    setDirection(newDir);
  }, [direction, readable, spotIn, keepSpot, work.work_id]);

  // ── 目次 ──
  const openToc = useCallback(() => {
    let at = 0;
    if (directionRef.current === "vertical") {
      at = Number(document.querySelector<HTMLElement>(".vtext")?.dataset.section ?? 0);
    } else {
      // 上の帯のすぐ下にある章（章の頭へ飛んだ直後は、その章）
      const head = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      horizontalRef.current?.querySelectorAll<HTMLElement>("[data-section-index]").forEach((el) => {
        if (el.getBoundingClientRect().top <= head + 40) at = Number(el.dataset.sectionIndex);
      });
    }
    setTocAt(at);
  }, []);
  const jumpToSection = useCallback(
    (sectionIndex: number) => {
      setTocAt(null);
      markJump();
      if (directionRef.current === "vertical") {
        window.dispatchEvent(new CustomEvent("hitofumi-jump-page", { detail: { sectionIndex, head: true } }));
        return;
      }
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(`[data-section-index="${sectionIndex}"]`);
        if (!el) return;
        // 長い作品では何百画面も離れているので、流さずにすぐ開く
        el.scrollIntoView({ behavior: "instant", block: "start" });
        flashSectionHead(el);
      });
    },
    [markJump],
  );

  const persistShiori = useCallback(() => {
    const cur = getShiori(work.work_id);
    // 栞を動かさないときは、「読んだところ」も栞のところに戻しておく（作品ページ・ホームの％と、開く場所をそろえる）
    const keepAt = (ratio: number | undefined) => {
      if (ratio == null) return;
      saveProgressDirect({
        workId: work.work_id,
        page: 0,
        totalPages: 1,
        direction: directionRef.current,
        scrollRatio: ratio,
        updatedAt: Date.now(),
      });
    };
    const keep = () => keepAt(cur?.ratio);
    const save = (c: Candidate) =>
      saveShiori({
        workId: work.work_id,
        text: c.kind,
        sectionIndex: c.si,
        line: c.li,
        offset: c.offset,
        excerpt: c.excerpt,
        lead: c.lead,
        context: c.context,
        ratio: c.ratio,
      });
    const j = jumpRef.current;
    if (j) {
      // 飛んだ先で読み進めていない: 栞は動かさず、％も飛ぶ前に読んでいたところへ
      if (cur) return keep();
      const before = j.fromCand;
      if (before && !before.atStart && totalChars >= 600) {
        save(before);
        keepAt(before.ratio);
      } else {
        keepAt(j.fromRatio);
      }
      return;
    }
    if (finishedRef.current) {
      removeShiori(work.work_id); // 読み終えたら外す
      return;
    }
    const c = candidateRef.current;
    if (!c || totalChars < 600) return; // 1〜2 画面で終わる短い作品には挟まない
    if (cur) {
      // 章を組み直したあとは、覚えた番号の章と今の章がずれるので、いまの本文での位置で比べる
      const curLines = linesByKind[cur.text];
      const at = locateShiori(cur, curLines.map(() => cur.text), curLines, sections.map((sec) => sec.readable_split));
      // 栞のところが見つからないときは、「読んだところ」の％で比べる
      const back = at ? orderOf(c, linesByKind[c.kind]) <= orderOf(at, curLines) : cur.ratio != null && c.ratio <= cur.ratio;
      if (back) return keep(); // 読み返していた: 栞は先へだけ進む
    } else if (c.atStart) {
      return; // 最初の画面だけ見て離れた
    }
    save(c);
  }, [work.work_id, linesByKind, totalChars, sections]);

  useEffect(() => {
    captureTopRef.current = captureTop;
    persistShioriRef.current = persistShiori;
  }, [captureTop, persistShiori]);
  // 離れるとき: 本文が画面から消える前に、いちばん上の字を測っておく（すぐ戻ったときも、離れた場所に挟む）
  useLayoutEffect(() => () => captureTopRef.current(), []);

  // 「他の作品を読む」を毎回シャッフル
  const shuffledOtherWorks = useMemo(() => randomShuffle(otherWorks).slice(0, 4), [otherWorks]);

  // サイトの中から移ってきたとき: 向き・位置を localStorage から読むまでの一瞬
  if (!mounted && !fromServer) {
    return (
      <div className="flex min-h-dvh flex-col">
        <ReaderTopBar title={work.title} workId={work.work_id} />
        <div className="flex flex-1 items-center justify-center">
          <p className="text-[13px] text-mute">読み込み中…</p>
        </div>
      </div>
    );
  }

  const otherLists: { key: string; title: string; href?: string; works: WorkBrief[] }[] = [
    ...(sameAuthorWorks.length > 0
      ? [{ key: "author", title: `${work.author}のほかの作品`, href: `/author/${encodeURIComponent(work.author)}`, works: sameAuthorWorks }]
      : []),
    ...(sameGenreWorks.length > 0
      ? [{ key: "genre", title: `${work.genre}のほかの作品`, href: `/genre/${encodeURIComponent(work.genre)}`, works: sameGenreWorks }]
      : []),
    ...(mounted && sameAuthorWorks.length === 0 && sameGenreWorks.length === 0 && shuffledOtherWorks.length > 0
      ? [{ key: "other", title: "ほかの作品を読む", works: shuffledOtherWorks }]
      : []),
  ];

  // 本文の下の操作: 一文の一覧・貼った付箋の一覧・付箋を貼る
  const pill = "press flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold";
  const readerControls = (
    <>
      {work.punchlines.length > 0 && !bookmarkMode && (
        <button
          type="button"
          onClick={() => setShowPunchlines(true)}
          className={`${pill} bg-ground text-ink shadow-[inset_0_0_0_1px_var(--line)]`}
          aria-label={`この作品の一文 ${work.punchlines.length}件`}
        >
          一文 <span className="num">{work.punchlines.length}</span>
        </button>
      )}

      {workBookmarks.length > 0 && !bookmarkMode && (
        <button
          type="button"
          onClick={() => setShowBookmarks(true)}
          className={`${pill} bg-mark text-on-mark`}
          aria-label={`貼った付箋 ${workBookmarks.length}件`}
        >
          <Icon name="bookmark" size={14} filled strokeWidth={2} />
          付箋 <span className="num">{workBookmarks.length}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          setBookmarkMode(!bookmarkMode);
          setPasted(null);
          picker.cancel();
        }}
        aria-pressed={bookmarkMode}
        aria-label={bookmarkMode ? "付箋を貼るのをやめる" : "付箋を貼る"}
        className={`${pill} ${bookmarkMode ? "bg-ink text-on-ink" : "bg-ground text-ink shadow-[inset_0_0_0_1px_var(--line)]"}`}
      >
        <Icon name={bookmarkMode ? "close" : "plus"} size={15} strokeWidth={2} />
        {bookmarkMode ? "やめる" : workBookmarks.length > 0 ? "貼る" : "付箋を貼る"}
      </button>
    </>
  );

  return (
    <div className={`flex flex-col ${direction === "vertical" ? "h-dvh overflow-hidden" : "min-h-dvh"} ${mounted ? "" : "reader-opening"}`}>
      {!mounted && <p className="reader-wait text-[13px] text-mute">読み込み中…</p>}
      <ReaderTopBar title={work.title} workId={work.work_id} onOpenToc={sections.length > 1 ? openToc : undefined}>
        {/* 読み方の切り替え */}
        <div className="flex items-center gap-1.5" role="group" aria-label="読む向き">
          {(["horizontal", "vertical"] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => handleDirectionSwitch(dir)}
              aria-pressed={direction === dir}
              className="chip !h-9 !px-3"
            >
              {dir === "horizontal" ? "横読み" : "縦読み"}
            </button>
          ))}
        </div>

        {/* 字の大きさ */}
        <div className="flex items-center rounded-full shadow-[inset_0_0_0_1px_var(--line)]" role="group" aria-label="字の大きさ">
          <button
            type="button"
            onClick={() => changeFontSize(-FONT_STEP)}
            disabled={fontSize <= FONT_MIN}
            className="icon-btn !h-9 !w-9 disabled:opacity-30"
            aria-label="字を小さく"
          >
            <span className="font-mincho text-[13px] font-bold">A</span>
          </button>
          <span className="num w-6 text-center text-[12px] text-mute" aria-live="polite">
            {fontSize}
          </span>
          <button
            type="button"
            onClick={() => changeFontSize(FONT_STEP)}
            disabled={fontSize >= FONT_MAX}
            className="icon-btn !h-9 !w-9 disabled:opacity-30"
            aria-label="字を大きく"
          >
            <span className="font-mincho text-[18px] font-bold">A</span>
          </button>
        </div>

        {/* 現代の文章に整えた版 */}
        {hasReadable && (
          <button
            type="button"
            onClick={handleReadableSwitch}
            aria-pressed={readable}
            className="chip !h-9 !px-3"
          >
            読みやすく
          </button>
        )}
      </ReaderTopBar>

      {/* ── 横読み ── */}
      {direction === "horizontal" && (
        <main
          ref={horizontalRef}
          onPointerDown={
            bookmarkMode
              ? (e) => {
                  if (e.button !== 0) return;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // つかめなくても、なぞるのはそのまま続ける
                  }
                  picker.start(e.clientX, e.clientY);
                }
              : undefined
          }
          onPointerMove={bookmarkMode ? (e) => picker.move(e.clientX, e.clientY) : undefined}
          onPointerUp={bookmarkMode ? () => picker.end() : undefined}
          onPointerCancel={bookmarkMode ? () => picker.cancel() : undefined}
          className={`mx-auto w-full max-w-[720px] px-6 pt-10 pb-40 lg:px-10 lg:pt-16 ${bookmarkMode ? "cursor-text select-none" : ""}`}
          style={bookmarkMode ? { WebkitTouchCallout: "none", WebkitUserSelect: "none", touchAction: "none" } : undefined}
        >
          {sections.map((sec, si) => (
            <section key={sec.section_id} data-section-index={si} className="mb-16 scroll-mt-[124px]">
              <div
                data-section-head
                className="-mx-2 mb-7 flex items-baseline gap-3 rounded-md border-b border-line px-2 pt-1 pb-3 transition-colors duration-300"
              >
                {!isNumberTitle(sec.title) && <span className="num shrink-0 text-[13px] text-mute">{si + 1}</span>}
                <h2 className="min-w-0 font-mincho text-[17px] font-bold leading-[1.5]">{sec.title}</h2>
                {punchlineCountBySection[si] > 0 && (
                  <span className="ml-auto shrink-0 text-[12px] font-bold text-mute" title="この章にある一文の数">
                    一文 <span className="num">{punchlineCountBySection[si]}</span>
                  </span>
                )}
              </div>

              <div
                className="whitespace-pre-wrap font-mincho font-medium leading-[2.1] tracking-[0.03em] text-ink [overflow-wrap:anywhere]"
                style={{ fontSize }}
              >
                {sectionTexts[si].split("\n").map((line, li, lines) => {
                  // --- 区切り（余白にする）
                  if (line.trim() === "---") return <div key={li} aria-hidden className="h-[1.5em]" />;
                  // ## 見出し
                  if (line.startsWith("## ")) {
                    return (
                      <p key={li} className="mt-[1.4em] mb-[0.8em] text-[1.1em] font-bold">
                        {renderWithRuby(line.slice(3))}
                      </p>
                    );
                  }
                  // 連の切れ目（見出しのすぐ後ろは、見出しの余白で足りる）
                  if (sectionGaps[si] && !line.trim() && !lines[li - 1]?.startsWith("## ")) {
                    return <p key={li} data-si={si} data-li={li} aria-hidden className="h-[1.2em]" />;
                  }
                  return (
                    <p key={li} data-si={si} data-li={li} className={`mb-[0.55em] ${sectionIndents[si]?.[li] ? "indent-[1.03em]" : ""}`}>
                      {renderMarkedLine(line, workMarks.marks[si]?.get(li))}
                    </p>
                  );
                })}
              </div>
            </section>
          ))}

          {/* 読み終えたら */}
          <section data-reader-end className="mt-24 border-t border-ink pt-10">
            <p className="text-[13px] text-mute">{work.partial ? "載せているのは、ここまでです" : "読み終えました"}</p>
            <p className="sentence mt-2 text-[30px] font-extrabold leading-[1.4] lg:text-[38px]">『{work.title}』</p>
            <p className="mt-2 text-[14px] text-mute">{work.author}</p>
            {work.partial && (
              <a href={work.partial.url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-[14px] font-bold underline decoration-line underline-offset-[6px] hover:decoration-ink">
                続きを青空文庫で読む
              </a>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={`/work/${work.work_id}`} className="btn btn-solid sm:min-w-[220px]">
                作品のページへ
              </Link>
              <Link href="/" className="btn btn-line sm:min-w-[160px]">
                ホームへ
              </Link>
            </div>

            {otherLists.map((list) => (
              <div key={list.key} className="mt-14">
                <div className="mb-2 flex items-end justify-between gap-4">
                  <h2 className="text-[15px] font-black">{list.title}</h2>
                  {list.href && (
                    <Link
                      href={list.href}
                      className="shrink-0 text-[13px] font-bold underline decoration-line decoration-1 underline-offset-[6px] hover:decoration-ink"
                    >
                      すべて見る
                    </Link>
                  )}
                </div>
                <div>
                  {list.works.map((w) => (
                    <WorkRow key={w.work_id} work={w} />
                  ))}
                </div>
              </div>
            ))}
          </section>
        </main>
      )}

      {/* ── 縦読み（ページ送り） ── */}
      {direction === "vertical" && (
        <VerticalReader
          sections={sections}
          readable={readable}
          fontSize={fontSize}
          work={work}
          allWorks={allWorks}
          otherWorks={otherWorks}
          sameAuthorWorks={sameAuthorWorks}
          sameGenreWorks={sameGenreWorks}
          initialProgress={progressRef.current}
          resumeAt={vResume}
          switchAt={vSwitch}
          onSeek={() => {
            markJump();
          }}
          onProgressChange={handleVerticalProgress}
          bookmarks={workBookmarks}
          jumpToBookmarkId={jumpToBookmarkId}
          onJumpComplete={() => setJumpToBookmarkId(null)}
          bookmarkMode={bookmarkMode}
          punchlineCounts={punchlineCountBySection}
          sectionMarks={workMarks.marks}
          controls={readerControls}
          onBookmarkPointer={(phase, x, y) => {
            if (phase === "start") picker.start(x, y);
            else if (phase === "move") picker.move(x, y);
            else if (phase === "end") picker.end();
            else picker.cancel();
          }}
        />
      )}

      {/* ── 付箋を貼るときの案内 ── */}
      {bookmarkMode && (
        <div
          className="animate-fade-in pointer-events-none fixed inset-x-0 z-40 flex justify-center"
          style={{
            bottom: direction === "vertical" ? "calc(132px + env(safe-area-inset-bottom, 0px))" : "calc(76px + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <p className="rounded-full bg-ink px-4 py-2 text-[13px] font-bold text-on-ink">文をタップするか、なぞって貼る</p>
        </div>
      )}

      {/* ── 下の帯: 読んだところと操作（縦読みでは本文の下に並べる） ── */}
      {direction === "horizontal" && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <div className="absolute inset-x-0 -top-px h-[2px]">
            <div ref={hProgressRef} className="h-full bg-ink" style={{ width: "0%" }} />
          </div>
          <div className="mx-auto flex h-14 max-w-[720px] items-center gap-2 px-4 lg:px-10">
            <span className="mr-auto text-[12px] text-mute">
              <span ref={hPercentRef} className="num">0</span>%
            </span>
            {readerControls}
          </div>
        </div>
      )}

      {/* ── 貼ったあと: メモを書く・取り消す ── */}
      {pasted && !memoFor && (
        <div
          className="animate-fade-in fixed inset-x-0 z-50 flex justify-center px-4"
          style={{
            bottom: direction === "vertical" ? "calc(132px + env(safe-area-inset-bottom, 0px))" : "calc(76px + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div role="status" className="flex items-center gap-1 rounded-full bg-ink py-1.5 pr-1.5 pl-4 text-[13px] font-bold text-on-ink">
            <span className="mr-2">付箋を貼りました</span>
            <button
              type="button"
              onClick={() => {
                setMemoFor(pasted);
                setBookmarkNote("");
                setPasted(null);
              }}
              className="press h-8 rounded-full bg-mark px-3 text-on-mark"
            >
              メモを書く
            </button>
            <button type="button" onClick={undoPaste} className="press h-8 rounded-full px-3">
              取り消す
            </button>
          </div>
        </div>
      )}

      {/* ── 付箋のメモ ── */}
      {memoFor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="付箋のメモ"
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5"
          onClick={() => setMemoFor(null)}
        >
          <div
            className="w-full max-w-[360px] rounded-3xl bg-ground p-5 text-ink shadow-[0_0_0_1px_var(--line)]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="max-h-[30vh] overflow-y-auto font-mincho text-[15px] font-medium leading-[1.9]">
              <span className="bm-highlight">「{memoFor.excerpt}」</span>
            </p>

            <textarea
              autoFocus
              value={bookmarkNote}
              onChange={(e) => setBookmarkNote(e.target.value)}
              placeholder="メモ"
              aria-label="メモ"
              className="mt-4 min-h-[76px] w-full resize-none rounded-2xl border-none bg-surface px-3.5 py-3 text-[16px] leading-[1.7] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)]"
            />

            <div className="mt-4 flex items-center gap-2">
              <button type="button" onClick={() => setMemoFor(null)} className="btn btn-quiet btn-sm">
                やめる
              </button>
              <button type="button" onClick={handleShareExcerpt} className="btn btn-line btn-sm ml-auto">
                <Icon name="share" size={15} />
                シェア
              </button>
              <button type="button" onClick={handleSaveMemo} className="btn btn-solid btn-sm">
                保存する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 貼った付箋の一覧 ── */}
      {showBookmarks && (
        <BookmarkPanel
          bookmarks={workBookmarks}
          placedIds={placedBookmarkIds}
          workTitle={work.title}
          onUpdateNote={updateBookmarkNote}
          onRemove={removeBookmark}
          onClose={() => setShowBookmarks(false)}
          onJumpTo={(bookmarkId) => {
            setShowBookmarks(false);
            markJump();
            if (direction === "vertical") {
              setJumpToBookmarkId(bookmarkId);
            } else {
              requestAnimationFrame(() => {
                let el = document.getElementById(`bookmark-${bookmarkId}`);
                if (!el) {
                  const bm = workBookmarks.find((b) => b.id === bookmarkId);
                  if (bm) {
                    // 本文で見つからない付箋: 貼った行のあたり、行がわからなければ章の頭
                    const sec = document.querySelector<HTMLElement>(`[data-section-index="${bm.sectionIndex}"]`);
                    el = (bm.range && sec?.querySelector<HTMLElement>(`p[data-li="${bm.range.startLine}"]`)) || sec;
                  }
                }
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: el.dataset.sectionIndex ? "start" : "center" });
                  if (el.id?.startsWith("bookmark-")) flashMark(el);
                }
              });
            }
          }}
        />
      )}

      {/* ── 目次 ── */}
      {tocAt != null && (
        <TocPanel
          titles={sections.map((sec) => sec.title)}
          current={tocAt}
          workTitle={work.title}
          onClose={() => setTocAt(null)}
          onJumpTo={jumpToSection}
        />
      )}

      {/* ── この作品の一文 ── */}
      {showPunchlines && (
        <PunchlinePanel
          punchlines={work.punchlines}
          workTitle={work.title}
          onClose={() => setShowPunchlines(false)}
          onJumpTo={(punchlineId) => {
            setShowPunchlines(false);
            markJump();
            const sectionIndex = punchlineLocation.get(punchlineId);
            if (sectionIndex == null) return;

            if (direction === "vertical") {
              // 縦読み: その一文のページへ（本文で見つからなければ章の中の位置を一文の文字から見積もる）
              const punchline = work.punchlines.find((p) => p.id === punchlineId);
              window.dispatchEvent(
                new CustomEvent("hitofumi-jump-page", {
                  detail: { sectionIndex, punchlineId, punchlineText: punchline?.text },
                }),
              );
            } else {
              requestAnimationFrame(() => {
                // 横読み: 本文の一文へスクロールして一瞬濃くする
                // 行をまたぐ一文は行ごとに印があるので、最初の行へ飛び、全部の行を濃くする
                const marks = document.querySelectorAll<HTMLElement>(`[data-pl="${CSS.escape(punchlineId)}"]`);
                if (marks.length > 0) {
                  marks[0].scrollIntoView({ behavior: "smooth", block: "center" });
                  marks.forEach(flashMark);
                  return;
                }
                // 見つからなければ、その章の見出しへ
                const el = document.querySelector(`[data-section-index="${sectionIndex}"]`) as HTMLElement | null;
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "start" });
                  flashSectionHead(el);
                }
              });
            }
          }}
        />
      )}

      {/* 栞: 続きから開いたときに、読みかけの行の右の端へ一瞬だけ挟まる */}
      {hCue &&
        direction === "horizontal" &&
        createPortal(
          <div
            aria-hidden
            className="pointer-events-none absolute z-20 overflow-hidden"
            style={{ top: hCue.top, left: hCue.left, width: hCue.width, height: 14 }}
          >
            <div
              key={hCue.key}
              className="shiori-h"
              style={{ left: hCue.inset, top: 0, ["--shiori-from" as string]: `${hCue.width - hCue.inset}px`, animationDelay: "120ms" }}
              onAnimationEnd={() => setHCue(null)}
            />
          </div>,
          document.body,
        )}

      {/* シェアの結果 */}
      {shareToast && (
        <div
          role="status"
          className="animate-fade-in pointer-events-none fixed inset-x-0 z-[60] flex justify-center"
          style={{ bottom: "calc(120px + env(safe-area-inset-bottom, 0px))" }}
        >
          <span className="rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-on-ink">{shareToast}</span>
        </div>
      )}
    </div>
  );
}

/** 一文・付箋へ飛んだとき、その文を一瞬濃くする */
function flashMark(el: HTMLElement) {
  el.classList.remove("mark-flash");
  void el.offsetWidth;
  el.classList.add("mark-flash");
  setTimeout(() => el.classList.remove("mark-flash"), 1500);
}

/** 飛んだ先の章の見出しを、一瞬濃くする */
function flashSectionHead(section: HTMLElement) {
  const head = section.querySelector<HTMLElement>("[data-section-head]");
  if (!head) return;
  head.style.background = "var(--mark-soft)";
  setTimeout(() => {
    head.style.background = "";
  }, 1500);
}

/** 読書画面の上の帯: もどる・目次・題名・ホーム・白黒。下の段に読み方の操作 */
function ReaderTopBar({
  title,
  workId,
  onOpenToc,
  children,
}: {
  title: string;
  workId: string;
  /** 章が一つだけの作品では出さない */
  onOpenToc?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-ground">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-1 px-3 lg:gap-2 lg:px-8">
        <BackButton href={`/work/${workId}`} label="作品のページへ" />
        {onOpenToc && (
          <button type="button" onClick={onOpenToc} className="press h-10 shrink-0 rounded-full px-2 text-[13px] font-bold">
            目次
          </button>
        )}
        {/* 長い題は、せまい画面でも切れないように少し小さく */}
        <h1 className={`min-w-0 flex-1 truncate text-center font-mincho font-bold ${title.length > 11 ? "text-[12px] lg:text-[14px]" : "text-[14px]"}`}>{title}</h1>
        <Link href="/" className="icon-btn" aria-label="ホームへ" title="ホームへ">
          <Icon name="home" size={19} />
        </Link>
        <ThemeToggle />
      </div>
      {children && (
        <div className="hide-scrollbar mx-auto flex max-w-[1200px] items-center gap-2 overflow-x-auto px-4 pb-3 lg:justify-center lg:px-8">
          {children}
        </div>
      )}
    </header>
  );
}
