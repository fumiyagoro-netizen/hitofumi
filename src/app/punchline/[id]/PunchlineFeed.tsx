"use client";

/**
 * PunchlineFeed — TikTok-style vertical snap-scroll feed
 *
 * - Full-viewport cards with scroll-snap
 * - Loads punchlines in batches (BATCH_SIZE) for performance
 * - URL updates as user scrolls via history.replaceState
 * - Records history for each viewed card
 */

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import type { Punchline, Work } from "@/types/content";
import Tag from "@/components/Tag";
import ShareModal from "@/components/ShareModal";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";

const BATCH_SIZE = 20;

interface FeedPunchline {
  punchline: Punchline;
  work: Work;
}

interface Props {
  initial: FeedPunchline;
  all: FeedPunchline[];
}

export default function PunchlineFeed({ initial, all }: Props) {
  // Build feed: initial first, then rest shuffled (excluding initial)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const feed = useMemo(() => {
    const rest = all.filter((p) => p.punchline.id !== initial.punchline.id);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return [initial, ...rest];
  }, []);

  const [loaded, setLoaded] = useState(BATCH_SIZE);
  const containerRef = useRef<HTMLDivElement>(null);
  const visibleIdRef = useRef(initial.punchline.id);

  const visible = feed.slice(0, loaded);

  // Load more when scrolling near the end
  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    // Load more when within 3 screens of the end
    if (scrollHeight - scrollTop - clientHeight < clientHeight * 3) {
      setLoaded((prev) => Math.min(prev + BATCH_SIZE, feed.length));
    }
  }, [feed.length]);

  // IntersectionObserver to track visible card and update URL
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
              visibleIdRef.current = id;
              // Update URL without navigation
              window.history.replaceState(null, "", `/punchline/${id}`);
              // Record history
              const workId = entry.target.getAttribute("data-work-id");
              if (workId) addHistory(id, workId);
            }
          }
        }
      },
      {
        root: containerRef.current,
        threshold: 0.5,
      }
    );

    // Observe all cards
    const cards = containerRef.current?.querySelectorAll("[data-punchline-id]");
    cards?.forEach((card) => observerRef.current!.observe(card));
  }, [addHistory]);

  useEffect(() => {
    setupObserver();
    return () => observerRef.current?.disconnect();
  }, [setupObserver, loaded]);

  // Record initial card on mount
  useEffect(() => {
    addHistory(initial.punchline.id, initial.work.work_id);
  }, [initial.punchline.id, initial.work.work_id, addHistory]);

  return (
    <div
      ref={containerRef}
      className="h-dvh overflow-y-auto"
      style={{ scrollSnapType: "y mandatory" }}
      onScroll={handleScroll}
    >
      {visible.map((item) => (
        <FeedCard key={item.punchline.id} item={item} />
      ))}
    </div>
  );
}

/** Individual punchline card within the feed */
function FeedCard({ item }: { item: FeedPunchline }) {
  const { punchline: pl, work } = item;
  const [showShareModal, setShowShareModal] = useState(false);
  const { isFavorite, toggleFavorite } = useUserData();
  const favorited = isFavorite(pl.id);

  return (
    <div
      className="h-dvh flex flex-col relative overflow-hidden"
      style={{
        scrollSnapAlign: "start",
        background: `linear-gradient(160deg, ${pl.gradient[0]}, ${pl.gradient[1]})`,
      }}
      data-punchline-id={pl.id}
      data-work-id={work.work_id}
    >
      {/* Radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.08), transparent 60%)",
        }}
      />

      {/* Top bar */}
      <div className="relative z-[2] flex justify-between items-center shrink-0" style={{ padding: "14px 20px" }}>
        <Link
          href="/"
          className="flex items-center gap-1 no-underline"
          style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, fontFamily: "var(--font-gothic), sans-serif" }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </Link>
        <div className="flex items-center" style={{ gap: 8 }}>
          <button
            onClick={() => toggleFavorite(pl.id)}
            className="border-none rounded-lg cursor-pointer backdrop-blur-[8px] flex items-center justify-center"
            style={{
              background: "rgba(255,255,255,0.12)",
              padding: "6px 10px",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={favorited ? "#ff6b8a" : "none"} stroke={favorited ? "#ff6b8a" : "rgba(255,255,255,0.85)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
          <button
            onClick={() => setShowShareModal(true)}
            className="border-none rounded-lg cursor-pointer backdrop-blur-[8px] flex items-center gap-1.5"
            style={{
              background: "rgba(255,255,255,0.12)",
              padding: "6px 14px",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
              <polyline points="16 6 12 2 8 6" />
              <line x1="12" y1="2" x2="12" y2="15" />
            </svg>
            <span style={{ color: "rgba(255,255,255,0.85)", fontSize: 11, fontFamily: "var(--font-gothic), sans-serif" }}>
              シェア
            </span>
          </button>
        </div>
      </div>

      {/* Share Modal */}
      {showShareModal && (
        <ShareModal punchline={pl} work={work} onClose={() => setShowShareModal(false)} />
      )}

      {/* Scroll hint (down arrow) on first card */}

      {/* Main content */}
      <div className="flex-1 flex flex-col justify-center items-center relative z-[1] overflow-hidden" style={{ padding: "0 32px" }}>
        <div className="text-3xl mb-3 opacity-15">&#10077;</div>
        <div className="font-mincho text-[26px] font-extrabold leading-[1.7] text-white text-center whitespace-pre-line mb-4">
          {pl.text}
        </div>
        <Link
          href={`/work/${work.work_id}`}
          className="no-underline text-white/55 font-gothic text-[13px] hover:text-white/80 transition-colors"
          style={{ marginBottom: 12 }}
        >
          {work.author}「{work.title}」({work.year})
        </Link>
        <div className="flex gap-2">
          <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.85)">{pl.emotion}</Tag>
          <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.85)">{pl.situation}</Tag>
        </div>
      </div>

      {/* Bottom CTAs */}
      <div className="relative z-[2] shrink-0" style={{ padding: "12px 24px 44px" }}>
        <Link
          href={`/punchline/${pl.id}/explanation`}
          className="block text-center rounded-[14px] text-[15px] font-gothic font-bold cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.97] no-underline mb-3"
          style={{
            padding: "15px 20px",
            background: "rgba(255,255,255,0.95)",
            color: pl.gradient[0],
            boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
          }}
        >
          この一文の背景を知る →
        </Link>
        <Link
          href={`/work/${work.work_id}`}
          className="block text-center rounded-[14px] text-[13px] font-gothic cursor-pointer no-underline"
          style={{
            padding: "12px 20px",
            color: "rgba(255,255,255,0.5)",
            background: "rgba(255,255,255,0.08)",
          }}
        >
          『{work.title}』を見る
        </Link>
      </div>
    </div>
  );
}
