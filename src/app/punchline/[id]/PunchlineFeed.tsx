"use client";

/**
 * PunchlineFeed — TikTok-style vertical snap-scroll feed
 *
 * - Full-viewport cards with scroll-snap
 * - Loads punchlines in batches (BATCH_SIZE) for performance
 * - URL updates as user scrolls via history.replaceState
 * - Records history for each viewed card
 * - Tracks dwell time per punchline and uses it for recommendation scoring
 */

import { useState, useRef, useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import type { PunchlineBrief, WorkBrief } from "@/types/content";
import Icon from "@/components/Icon";
import Phrases from "@/components/Phrases";
import { useToast } from "@/components/Toast";
import { readingTimeText, sentenceSizeClass } from "@/lib/format";
import ShareModal from "@/components/ShareModal";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";
import { getDwellTimes, addDwellTime } from "@/lib/storage";
import Logo from "@/components/Logo";

const BATCH_SIZE = 20;
/** Minimum dwell time (ms) to count a punchline as "viewed" */
const VIEWED_THRESHOLD_MS = 3000;

interface FeedPunchline {
  punchline: PunchlineBrief;
  work: WorkBrief;
}

interface Props {
  initial: FeedPunchline;
  all: FeedPunchline[];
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
  initial: FeedPunchline,
  all: FeedPunchline[],
): FeedPunchline[] {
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

export default function PunchlineFeed({ initial, all }: Props) {
  // サーバーと最初の描画では最初の一文だけを出し、閲覧記録（localStorage）を読むのはブラウザに載ってから。
  // こうしないとサーバーとブラウザで2枚目以降の並びが食い違う（ハイドレーションのずれ）。
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const feed = useMemo(() => (mounted ? buildScoredFeed(initial, all) : [initial]), [mounted]);

  const [loaded, setLoaded] = useState(BATCH_SIZE);
  const containerRef = useRef<HTMLDivElement>(null);
  const visibleIdRef = useRef(initial.punchline.id);

  // Dwell time tracking refs
  const dwellStartRef = useRef<number>(Date.now());
  const dwellIdRef = useRef<string>(initial.punchline.id);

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
}: {
  item: FeedPunchline;
  viewed: boolean;
  isFirst: boolean;
}) {
  const { punchline: pl, work } = item;
  const [showShareModal, setShowShareModal] = useState(false);
  const { isFavorite, toggleFavorite } = useUserData();
  const toast = useToast();
  const favorited = isFavorite(pl.id);
  const isOpening = pl.position === "冒頭";

  return (
    <section
      className="relative flex h-dvh flex-col overflow-hidden bg-ground"
      style={{ scrollSnapAlign: "start" }}
      data-punchline-id={pl.id}
      data-work-id={work.work_id}
    >
      {/* Top bar */}
      <div className="wrap flex h-14 shrink-0 items-center justify-between lg:h-[72px]">
        <Link href="/" aria-label="ホームへ" className="-ml-2 flex items-center">
          <span className="icon-btn">
            <Icon name="back" size={20} />
          </span>
          <Logo title="" className="ml-1 hidden h-[18px] sm:block" />
        </Link>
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
        {isOpening && <p className="mb-5 text-[13px] font-bold lg:mb-8">書きだし</p>}
        <p className={`sentence sentence-display whitespace-pre-line font-extrabold ${sentenceSizeClass(pl.text, "feed")}`}>
          <Phrases text={pl.text} />
        </p>
        <p className="mt-6 text-[14px] lg:mt-10 lg:text-[16px]">
          <Link href={`/author/${encodeURIComponent(work.author)}`} className="no-underline underline-offset-4 hover:underline">
            {work.author}
          </Link>
          <Link href={`/work/${work.work_id}`} className="font-mincho font-bold no-underline underline-offset-4 hover:underline">
            『{work.title}』
          </Link>
          {work.year ? <span className="num ml-2 text-mute">{work.year}</span> : null}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={`/search?q=${encodeURIComponent(pl.emotion)}`} className="chip !h-8 !px-3.5 !text-[12px]">
            {pl.emotion}
          </Link>
          <Link href={`/search?q=${encodeURIComponent(pl.situation)}`} className="chip !h-8 !px-3.5 !text-[12px]">
            {pl.situation}
          </Link>
        </div>
      </div>

      {/* Bottom CTAs */}
      <div className="wrap shrink-0 pb-[calc(20px+env(safe-area-inset-bottom,0px))] lg:pb-12">
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
          {isOpening ? (
            <Link href={`/work/${work.work_id}/read`} className="btn btn-solid !px-5">
              作品を読む
              <span className="num font-medium opacity-60">{readingTimeText(work.reading_time_min)}</span>
            </Link>
          ) : (
            <Link href={`/punchline/${pl.id}/explanation`} className="btn btn-solid !px-5">
              一文の背景
            </Link>
          )}
          <Link href={`/work/${work.work_id}`} className="btn btn-line !px-5">
            あらすじ
          </Link>
        </div>
        <p className={`mt-4 flex items-center justify-center gap-1.5 text-[12px] text-mute sm:justify-start ${isFirst ? "" : "invisible"}`}>
          上にスワイプで次の一文
        </p>
      </div>
    </section>
  );
}
