"use client";

/**
 * PunchlineFeed — TikTok-style vertical snap-scroll feed
 *
 * - Full-viewport cards with scroll-snap
 * - Loads punchlines in batches (BATCH_SIZE) for performance
 * - 全部の一文は /data/feed.json から後で読み込む（ページには、開いた一文だけが入っている）
 * - URL updates as user scrolls via history.replaceState
 * - Records history for each viewed card
 * - Tracks dwell time per punchline and uses it for recommendation scoring
 */

import { useState, useRef, useCallback, useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import type { FeedItem, Haikei } from "@/types/content";
import Icon from "@/components/Icon";
import Phrases from "@/components/Phrases";
import { useToast } from "@/components/Toast";
import { readingTimeText, sentenceSizeClass } from "@/lib/format";
import ShareModal from "@/components/ShareModal";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";
import { getDwellTimes, addDwellTime } from "@/lib/storage";
import { HAIKEI_HASH, hasHaikei, loadFeed, loadHaikei } from "@/lib/feed";
import { sourceShortName } from "@/lib/genbun";
import Logo from "@/components/Logo";
import HaikeiSheet from "./HaikeiSheet";

const BATCH_SIZE = 20;
/** Minimum dwell time (ms) to count a punchline as "viewed" */
const VIEWED_THRESHOLD_MS = 3000;

interface Props {
  initial: FeedItem;
  /** 開いた一文の背景（書きだしの一文では、解説と原文） */
  haikei: Haikei | null;
  /** 開いた一文と同じ作品の、ほかの一文 */
  siblings: FeedItem["punchline"][];
}

/** この一文のあとに流す一文: 作家の名言集から来たらその作家だけ、書きだしからは書きだしだけ、ほかは書きだし以外 */
function pickFeed(initial: FeedItem, all: FeedItem[], author: string | null): FeedItem[] {
  if (author) return all.filter((p) => p.work.author === author);
  const isOpening = !hasHaikei(initial.punchline.id);
  return all.filter((p) => !hasHaikei(p.punchline.id) === isOpening);
}

/**
 * めくった並びの控え（開いた一文の id ごと）。めくると番地（URL）だけがその一文に変わるので、
 * ほかのページへ行って「戻る」で帰ったとき、控えがないと最初の一文に戻ってしまう。
 */
const keptFeeds = new Map<string, FeedItem[]>();
const KEPT_FEEDS_MAX = 10;

function keepFeed(initialId: string, feed: FeedItem[]) {
  keptFeeds.delete(initialId);
  keptFeeds.set(initialId, feed);
  if (keptFeeds.size > KEPT_FEEDS_MAX) keptFeeds.delete(keptFeeds.keys().next().value!);
}

/** いまの番地（URL）が指す一文の id */
function idInUrl(): string {
  return decodeURIComponent(window.location.pathname.split("/")[2] ?? "");
}

/** 板（シェア・意味と背景など）が開いているか */
function isDialogOpen(): boolean {
  return [...document.querySelectorAll('[aria-modal="true"]')].some((el) => el.getClientRects().length > 0);
}

// ---------------------------------------------------------------------------
// Scoring helpers
// ---------------------------------------------------------------------------

/**
 * Build a scored & sorted feed based on dwell-time affinity.
 * The initial punchline is always first; the rest are scored and sorted
 * with a randomness factor for serendipity.
 */
function buildScoredFeed(
  initial: FeedItem,
  all: FeedItem[],
): FeedItem[] {
  const dwellTimes = getDwellTimes();
  const rest = all.filter((p) => p.punchline.id !== initial.punchline.id);

  // Determine the user's preferred emotions and impact_types from high-dwell punchlines
  const affinityEmotions: Record<string, number> = {};
  const affinityImpacts: Record<string, number> = {};

  for (const [plId, ms] of Object.entries(dwellTimes)) {
    if (ms < VIEWED_THRESHOLD_MS) continue;
    const item = all.find((p) => p.punchline.id === plId);
    if (!item) continue;
    const weight = Math.min(ms / 10000, 5); // cap weight at 5
    affinityEmotions[item.punchline.emotion] =
      (affinityEmotions[item.punchline.emotion] ?? 0) + weight;
    affinityImpacts[item.punchline.impact_type] =
      (affinityImpacts[item.punchline.impact_type] ?? 0) + weight;
  }

  const hasAffinity =
    Object.keys(affinityEmotions).length > 0 ||
    Object.keys(affinityImpacts).length > 0;

  // Score each punchline
  const scored = rest.map((item) => {
    const pl = item.punchline;
    const myDwell = dwellTimes[pl.id] ?? 0;
    let score = 0;

    if (hasAffinity) {
      // Affinity boost: emotion match
      score += (affinityEmotions[pl.emotion] ?? 0) * 2;
      // Affinity boost: impact_type match
      score += (affinityImpacts[pl.impact_type] ?? 0) * 1.5;
    }

    // Discovery bonus for unseen punchlines
    if (myDwell === 0) {
      score += 3;
    } else if (myDwell < VIEWED_THRESHOLD_MS) {
      // Briefly seen — small boost to re-surface
      score += 1;
    } else {
      // Already well-viewed — deprioritize (but don't remove)
      score -= Math.min(myDwell / 15000, 4);
    }

    // Random factor for serendipity (0 to 2)
    score += Math.random() * 2;

    return { item, score };
  });

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  return [initial, ...scored.map((s) => s.item)];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const subscribeNothing = () => () => {};

export default function PunchlineFeed({ initial, haikei, siblings }: Props) {
  // サーバーと最初の描画では最初の一文だけを出し、閲覧記録（localStorage）を読むのはブラウザに載ってから。
  // こうしないとサーバーとブラウザで2枚目以降の並びが食い違う（ハイドレーションのずれ）。
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  /** このページから見始めたか（サイトの中から来たのではない） */
  const [landed] = useState(!mounted);
  const [all, setAll] = useState<FeedItem[] | null>(null);
  const [feed, setFeed] = useState<FeedItem[]>(() => [initial]);
  const [loaded, setLoaded] = useState(BATCH_SIZE);
  const containerRef = useRef<HTMLDivElement>(null);
  const visibleIdRef = useRef(initial.punchline.id);

  // Dwell time tracking refs
  const dwellStartRef = useRef<number>(Date.now());
  const dwellIdRef = useRef<string>(initial.punchline.id);

  /** 「戻る」で帰ってきたとき、見ていた一文の所まで並びを戻す */
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const showFeed = useCallback((next: FeedItem[]) => {
    const at = idInUrl();
    const i = next.findIndex((p) => p.punchline.id === at);
    setFeed(next);
    if (i > 0) {
      setLoaded((n) => Math.max(n, i + BATCH_SIZE));
      setReturnTo(at);
    }
  }, []);
  useLayoutEffect(() => {
    const kept = keptFeeds.get(initial.punchline.id);
    // 描く前に並びを戻し、最初の一文が一瞬見えるのを防ぐ
    if (kept && idInUrl() !== initial.punchline.id) showFeed(kept);
  }, [initial.punchline.id, showFeed]);
  useLayoutEffect(() => {
    if (!returnTo) return;
    const card = containerRef.current?.querySelector<HTMLElement>(`[data-punchline-id="${CSS.escape(returnTo)}"]`);
    if (!card) return;
    visibleIdRef.current = returnTo;
    dwellIdRef.current = returnTo;
    dwellStartRef.current = Date.now();
    containerRef.current!.scrollTop = card.offsetTop;
  }, [returnTo]);

  // 続きの一文を読み込む。電波が切れていたら、つながったときに読み直す
  useEffect(() => {
    let on = true;
    const author = new URLSearchParams(window.location.search).get("author");
    const load = () => {
      loadFeed().then(
        (items) => {
          if (!on) return;
          window.removeEventListener("online", load);
          setAll(items);
          // 「戻る」で帰ってきて、並びを控えから戻したときは、並べ直さない
          if (keptFeeds.has(initial.punchline.id) && idInUrl() !== initial.punchline.id) return;
          const next = buildScoredFeed(initial, pickFeed(initial, items, author));
          keepFeed(initial.punchline.id, next);
          showFeed(next);
        },
        () => {},
      );
    };
    load();
    window.addEventListener("online", load);
    return () => {
      on = false;
      window.removeEventListener("online", load);
    };
    // 開いた一文が変わったときだけ（initial はページごとに同じ）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.punchline.id]);

  // Track which punchlines have been viewed (dwell > threshold) — for the indicator
  const storedViewedIds = useMemo(() => {
    if (!mounted) return new Set<string>();
    return new Set(
      Object.entries(getDwellTimes())
        .filter(([, ms]) => ms >= VIEWED_THRESHOLD_MS)
        .map(([id]) => id),
    );
  }, [mounted]);
  const [viewedIds, setViewedIds] = useState<Set<string>>(() => new Set());

  const visible = feed.slice(0, loaded);

  // Flush dwell time for the currently visible card
  const flushDwell = useCallback(() => {
    const elapsed = Date.now() - dwellStartRef.current;
    if (elapsed > 200 && dwellIdRef.current) {
      addDwellTime(dwellIdRef.current, elapsed);
      // Update viewed set if crossed threshold
      const updated = getDwellTimes();
      if (
        (updated[dwellIdRef.current] ?? 0) >= VIEWED_THRESHOLD_MS
      ) {
        setViewedIds((prev) => {
          if (prev.has(dwellIdRef.current)) return prev;
          const next = new Set(prev);
          next.add(dwellIdRef.current);
          return next;
        });
      }
    }
  }, []);

  // Flush dwell on unmount / page hide
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushDwell();
      } else {
        // Resumed — restart timer for current card
        dwellStartRef.current = Date.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      flushDwell();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [flushDwell]);

  // Load more when scrolling near the end
  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight - scrollTop - clientHeight < clientHeight * 3) {
      setLoaded((prev) => Math.min(prev + BATCH_SIZE, feed.length));
    }
  }, [feed.length]);

  // IntersectionObserver to track visible card, update URL, and manage dwell time
  const { addHistory } = useUserData();
  const observerRef = useRef<IntersectionObserver | null>(null);

  const setupObserver = useCallback(() => {
    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > 0.5) {
            const id = entry.target.getAttribute("data-punchline-id");
            if (id && id !== visibleIdRef.current) {
              // Flush dwell for the card we're leaving
              flushDwell();

              // Start new dwell tracking
              dwellIdRef.current = id;
              dwellStartRef.current = Date.now();

              visibleIdRef.current = id;
              // 前の一文のボタンが選ばれたままだと、Enter でそちらが動いてしまう
              const focused = document.activeElement;
              if (focused instanceof HTMLElement && containerRef.current?.contains(focused) && !entry.target.contains(focused)) focused.blur();
              window.history.replaceState(null, "", `/punchline/${id}`);
              const workId = entry.target.getAttribute("data-work-id");
              if (workId) addHistory(id, workId);
            }
          }
        }
      },
      {
        root: containerRef.current,
        threshold: 0.5,
      },
    );

    const cards =
      containerRef.current?.querySelectorAll("[data-punchline-id]");
    cards?.forEach((card) => observerRef.current!.observe(card));
  }, [addHistory, flushDwell]);

  // 並びが決まった後（feed.length が変わる）にも見張り直す
  useEffect(() => {
    setupObserver();
    return () => observerRef.current?.disconnect();
  }, [setupObserver, loaded, feed.length]);

  // キーボードの ↓ ↑ PageDown PageUp でもめくれるようにする
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
      const el = containerRef.current;
      if (!step || !el || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || isDialogOpen()) return;
      e.preventDefault();
      const at = Math.round(el.scrollTop / el.clientHeight);
      el.scrollTo({ top: (at + step) * el.clientHeight, behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Record initial card on mount
  useEffect(() => {
    addHistory(initial.punchline.id, initial.work.work_id);
  }, [initial.punchline.id, initial.work.work_id, addHistory]);

  return (
    <div
      ref={containerRef}
      className="h-dvh overflow-y-auto bg-ground"
      style={{ scrollSnapType: "y mandatory" }}
      onScroll={handleScroll}
    >
      {visible.map((item, i) => (
        <FeedCard
          key={item.punchline.id}
          item={item}
          viewed={storedViewedIds.has(item.punchline.id) || viewedIds.has(item.punchline.id)}
          isFirst={i === 0}
          landed={landed}
          haikei={i === 0 ? haikei : null}
          siblings={
            i === 0
              ? siblings
              : (all ?? [])
                  .filter((p) => p.work.work_id === item.work.work_id && p.punchline.id !== item.punchline.id && hasHaikei(p.punchline.id))
                  .map((p) => p.punchline)
          }
        />
      ))}
    </div>
  );
}

/** Individual punchline card within the feed */
function FeedCard({
  item,
  viewed,
  isFirst,
  landed,
  haikei: given,
  siblings,
}: {
  item: FeedItem;
  viewed: boolean;
  isFirst: boolean;
  landed: boolean;
  haikei: Haikei | null;
  siblings: FeedItem["punchline"][];
}) {
  const { punchline: pl, work } = item;
  const [showShareModal, setShowShareModal] = useState(false);
  const { isFavorite, toggleFavorite } = useUserData();
  const toast = useToast();
  const favorited = isFavorite(pl.id);
  const withHaikei = hasHaikei(pl.id);

  const [open, setOpen] = useState(false);
  const [haikei, setHaikei] = useState<Haikei | null | "error">(given);
  const fetchHaikei = useCallback(() => {
    loadHaikei(work.work_id).then(
      (h) => setHaikei(h[pl.id] ?? "error"),
      () => setHaikei("error"),
    );
  }, [work.work_id, pl.id]);
  const showHaikei = useCallback(() => {
    setOpen(true);
    setHaikei((h) => (h === "error" ? null : h));
    if (!given) fetchHaikei();
  }, [given, fetchHaikei]);
  // 板を開いたら履歴に1つ積む。スマホの「戻る」で板だけが閉じ、先のページから戻ったときは板が開いた所に帰る
  const openHaikei = () => {
    showHaikei();
    window.history.pushState({ haikei: pl.id }, "");
  };
  const closeHaikei = useCallback(() => {
    if (window.history.state?.haikei === pl.id) window.history.back();
    else setOpen(false);
  }, [pl.id]);
  useEffect(() => {
    const follow = () => {
      if (window.history.state?.haikei === pl.id) showHaikei();
      else setOpen(false);
    };
    if (window.history.state?.haikei === pl.id) follow();
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, [pl.id, showHaikei]);
  // トップの「意味と背景」や、書きだしの一覧・作品ページから来たら、板を開いて始める。履歴は積まないので、「戻る」でそのまま前のページへ帰る
  useEffect(() => {
    if (!isFirst || window.location.hash !== `#${HAIKEI_HASH}`) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    // 一文が先に出てから、板がせり上がる
    setTimeout(showHaikei, 0);
  }, [isFirst, showHaikei]);
  const sheetId = `haikei-${pl.id}`;
  /** 板を開くボタン。ふつうの一文は「意味と背景」、書きだしの一文は「意味と原文」 */
  const sheetButton = {
    onClick: openHaikei,
    onPointerDown: () => {
      if (!haikei) loadHaikei(work.work_id).catch(() => {});
    },
    "aria-haspopup": "dialog",
    "aria-expanded": open,
    "aria-controls": sheetId,
  } as const;
  /** 開いたページの一文だけが、そのページの見出し */
  const Sentence = isFirst ? "h1" : "p";

  return (
    <section
      className="relative flex h-dvh flex-col overflow-hidden bg-ground"
      style={{ scrollSnapAlign: "start" }}
      data-punchline-id={pl.id}
      data-work-id={work.work_id}
    >
      {/* Top bar */}
      <div className="wrap flex h-14 shrink-0 items-center justify-between lg:h-[72px]">
        <div className="-ml-2 flex items-center">
          {/* 一覧や作品ページから来たら、来た所へ戻る。検索などから直接来たら、ホームへ */}
          {landed ? (
            <Link href="/" className="icon-btn" aria-label="ホームへ">
              <Icon name="back" size={20} />
            </Link>
          ) : (
            <button type="button" onClick={() => window.history.back()} className="icon-btn" aria-label="もどる">
              <Icon name="back" size={20} />
            </button>
          )}
          <Link href="/" aria-label="ひとふみ ホーム" className="flex h-11 items-center px-1">
            <Logo title="" className="h-[16px] sm:h-[18px]" />
          </Link>
        </div>
        <div className="-mr-2 flex items-center gap-0.5">
          {viewed && (
            <span className="mr-2 flex items-center gap-1 text-[12px] text-mute">
              <Icon name="check" size={14} strokeWidth={2} />
              読んだ
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              toggleFavorite(pl.id);
              toast.show(favorited ? "お気に入りから外しました" : "お気に入りに入れました");
            }}
            className="icon-btn"
            aria-pressed={favorited}
            aria-label={favorited ? "お気に入りから外す" : "お気に入りに入れる"}
          >
            <Icon name="heart" size={21} filled={favorited} />
          </button>
          <button type="button" onClick={() => setShowShareModal(true)} className="icon-btn" aria-label="シェアする">
            <Icon name="share" size={21} />
          </button>
        </div>
      </div>

      {/* Share Modal */}
      {showShareModal && (
        <ShareModal
          punchline={pl}
          work={work}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Main content */}
      <div className="wrap flex min-h-0 flex-1 flex-col justify-center">
        {!withHaikei && (
          <p className="mb-5 text-[13px] font-bold lg:mb-8">
            <Link href="/openings" className="-m-3 inline-block p-3 no-underline underline-offset-4 hover:underline">
              書きだし
            </Link>
          </p>
        )}
        <Sentence className={`sentence sentence-display whitespace-pre-line font-extrabold ${sentenceSizeClass(pl.text, "feed")}`}>
          <Phrases text={pl.text} />
        </Sentence>
        <p className="mt-6 flex flex-wrap items-baseline gap-x-2.5 text-[14px] lg:mt-10 lg:text-[16px]">
          <span>
            <Link href={`/author/${encodeURIComponent(work.author)}`} className="no-underline underline-offset-4 hover:underline">
              {work.author}
            </Link>
            <Link href={`/work/${work.work_id}`} className="font-mincho font-bold no-underline underline-offset-4 hover:underline">
              『{work.title}』
            </Link>
          </span>
          {work.year ? <span className="num text-mute">{work.year}</span> : null}
          {/* 作者の文そのものだと読まれないように、作者の名前のそばに置く */}
          {pl.rewritten && <span className="text-[12px] text-mute lg:text-[13px]">ひとふみが読みやすく直した文</span>}
        </p>
        {/* 書きだしの一文には、気持ちや場面の札がない（「冒頭」「書き出し」とだけ入っている） */}
        {withHaikei && (
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/search?q=${encodeURIComponent(pl.emotion)}`} className="chip !h-8 !px-3.5 !text-[12px]">
              {pl.emotion}
            </Link>
            <Link href={`/search?q=${encodeURIComponent(pl.situation)}`} className="chip !h-8 !px-3.5 !text-[12px]">
              {pl.situation}
            </Link>
          </div>
        )}
      </div>

      {/* Bottom CTAs */}
      <div className="wrap shrink-0 pb-[calc(20px+env(safe-area-inset-bottom,0px))] lg:pb-12">
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
          {withHaikei ? (
            <button type="button" {...sheetButton} className="btn btn-solid !px-5">
              意味と背景
            </button>
          ) : (
            <Link href={`/work/${work.work_id}/read`} className="btn btn-solid !px-5">
              作品を読む
              <span className="num font-medium opacity-60">{readingTimeText(work.reading_time_min)}</span>
            </Link>
          )}
          {withHaikei ? (
            <Link href={`/work/${work.work_id}`} className="btn btn-line !px-5">
              あらすじ
            </Link>
          ) : (
            <button type="button" {...sheetButton} className="btn btn-line !px-5">
              意味と{sourceShortName(work.work_id)}
            </button>
          )}
        </div>
        <p className={`mt-4 flex items-center justify-center gap-1.5 text-[12px] text-mute sm:justify-start ${isFirst ? "" : "invisible"}`}>
          <span className="lg:hidden">上にスワイプで次の一文</span>
          <span className="hidden lg:inline">下にスクロールするか、↓ キーで次の一文</span>
        </p>
      </div>

      {(isFirst || open) && (
        <HaikeiSheet
          id={sheetId}
          open={open}
          item={item}
          haikei={haikei}
          siblings={siblings}
          onRetry={showHaikei}
          onClose={closeHaikei}
        />
      )}
    </section>
  );
}
