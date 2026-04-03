"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import type { Punchline, WorkMeta } from "@/types/content";
import Tag from "@/components/Tag";
import ShareModal from "@/components/ShareModal";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUserData } from "@/contexts/UserDataContext";
import { useToast } from "@/components/Toast";

interface Props {
  punchline: Punchline;
  work: WorkMeta;
  prevId: string | null;
  nextId: string | null;
}

export default function PunchlineView({ punchline: pl, work, prevId, nextId }: Props) {
  const [showShareModal, setShowShareModal] = useState(false);
  const router = useRouter();
  const { isFavorite, toggleFavorite, addHistory } = useUserData();
  const toast = useToast();
  const favorited = isFavorite(pl.id);

  // Record history on visit
  useEffect(() => {
    addHistory(pl.id, work.work_id);
  }, [pl.id, work.work_id, addHistory]);

  // Swipe handling for prev/next punchline
  const startX = useRef(0);
  const startY = useRef(0);
  const isDragging = useRef(false);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    isDragging.current = true;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!isDragging.current) return;
    isDragging.current = false;
    const dx = e.changedTouches[0].clientX - startX.current;
    const dy = e.changedTouches[0].clientY - startY.current;
    if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx > 0 && prevId) router.push(`/punchline/${prevId}`);
      if (dx < 0 && nextId) router.push(`/punchline/${nextId}`);
    }
  }, [prevId, nextId, router]);

  return (
    <div
      className="h-dvh flex flex-col relative overflow-hidden"
      style={{
        background: `linear-gradient(160deg, ${pl.gradient[0]}, ${pl.gradient[1]})`,
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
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
            onClick={() => {
              toggleFavorite(pl.id);
              toast.show(favorited ? "お気に入りから削除しました" : "お気に入りに追加しました");
            }}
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

      {/* Swipe indicators */}
      {prevId && (
        <div className="absolute left-2 top-1/2 -translate-y-1/2 z-[1]">
          <div className="text-white/15 text-lg">‹</div>
        </div>
      )}
      {nextId && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-[1]">
          <div className="text-white/15 text-lg">›</div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col justify-center items-center relative z-[1] animate-fade-up overflow-hidden" style={{ padding: "0 32px" }}>
        <div className="text-3xl mb-3 opacity-15">&#10077;</div>
        <div className="font-murecho text-[26px] font-extrabold leading-[1.7] text-white text-center whitespace-pre-line mb-4 animate-float">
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
      <div className="relative z-[2] animate-fade-up shrink-0" style={{ animationDelay: "0.15s", padding: "12px 24px 44px" }}>
        {pl.position !== "冒頭" ? (
          <>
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
              この言葉の背景を見る →
            </Link>
            <Link
              href={`/work/${work.work_id}`}
              className="block text-center rounded-[14px] text-[13px] font-gothic font-semibold cursor-pointer no-underline"
              style={{
                padding: "12px 20px",
                color: "rgba(255,255,255,0.7)",
                background: "rgba(255,255,255,0.08)",
              }}
            >
              この作品のあらすじを見る →
            </Link>
          </>
        ) : (
          <>
            <Link
              href={`/work/${work.work_id}/read`}
              className="block text-center rounded-[14px] text-[15px] font-gothic font-bold cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.97] no-underline mb-3"
              style={{
                padding: "15px 20px",
                background: "rgba(255,255,255,0.95)",
                color: pl.gradient[0],
                boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
              }}
            >
              この作品を読む →
            </Link>
            <Link
              href={`/work/${work.work_id}`}
              className="block text-center rounded-[14px] text-[13px] font-gothic font-semibold cursor-pointer no-underline"
              style={{
                padding: "12px 20px",
                color: "rgba(255,255,255,0.7)",
                background: "rgba(255,255,255,0.08)",
              }}
            >
              この作品のあらすじを見る →
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
