"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import type { Section, Work } from "@/types/content";
import { renderWithRuby } from "@/lib/ruby";
import { randomShuffle } from "@/lib/shuffle";
import Link from "next/link";

interface Props {
  sections: Section[];
  readable: boolean;
  fontSize: number;
  work: Work;
  otherWorks: Work[];
}

/**
 * 縦書きページネーション読書コンポーネント。
 * 全セクションを連続テキストとして表示し、
 * ビューポート幅でページ分割。左右タップ/スワイプでめくる。
 * 最終ページの次に読了画面を表示。
 */
export default function VerticalReader({
  sections,
  readable,
  fontSize,
  work,
  otherWorks,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const [page, setPage] = useState(0);
  const [textPages, setTextPages] = useState(1); // text-only page count
  const [pageWidth, setPageWidth] = useState(0);
  const [showCompletion, setShowCompletion] = useState(false);

  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isHorizontalRef = useRef<boolean | null>(null);
  const dragXRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isTouchRef = useRef(false);

  const THRESHOLD = 50;

  // 他の作品を毎回シャッフル
  const shuffledOtherWorks = useMemo(() => randomShuffle(otherWorks).slice(0, 3), [otherWorks]);

  // Total pages = text pages + 1 completion page
  const totalPages = textPages + 1;

  // ── Measure text pages ──
  useEffect(() => {
    const measure = () => {
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!outer || !inner) return;

      const w = outer.clientWidth;
      setPageWidth(w);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const contentWidth = inner.offsetWidth;
          const pages = Math.max(1, Math.ceil(contentWidth / w));
          setTextPages(pages);
          setPage(0);
          setShowCompletion(false);
        });
      });
    };

    measure();

    const observer = new ResizeObserver(measure);
    if (outerRef.current) observer.observe(outerRef.current);
    return () => observer.disconnect();
  }, [readable, fontSize, sections]);

  // ── Sync completion visibility ──
  useEffect(() => {
    setShowCompletion(page >= textPages);
  }, [page, textPages]);

  // ── Keyboard ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft")
        setPage((p) => Math.min(totalPages - 1, p + 1));
      if (e.key === "ArrowRight") setPage((p) => Math.max(0, p - 1));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [totalPages]);

  // ── Touch / Mouse for reading area ──
  const handleStart = useCallback((x: number, y: number) => {
    startXRef.current = x;
    startYRef.current = y;
    isHorizontalRef.current = null;
    dragXRef.current = 0;
    isDraggingRef.current = true;
    setIsDragging(true);
    setDragX(0);
  }, []);

  const handleMove = useCallback((x: number, y: number) => {
    if (!isDraggingRef.current) return;
    const dx = x - startXRef.current;
    const dy = y - startYRef.current;

    if (
      isHorizontalRef.current === null &&
      (Math.abs(dx) > 8 || Math.abs(dy) > 8)
    ) {
      isHorizontalRef.current = Math.abs(dx) > Math.abs(dy);
    }

    if (isHorizontalRef.current) {
      dragXRef.current = dx;
      setDragX(dx);
    }
  }, []);

  const handleEnd = useCallback(
    (x: number) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
      const dx = dragXRef.current;

      if (isHorizontalRef.current) {
        if (dx > THRESHOLD) {
          setPage((p) => Math.min(totalPages - 1, p + 1));
        } else if (dx < -THRESHOLD) {
          setPage((p) => Math.max(0, p - 1));
        }
      } else if (Math.abs(dx) < 5) {
        const rect = cardRef.current?.getBoundingClientRect();
        if (rect) {
          const relX = x - rect.left;
          if (relX < rect.width / 2) {
            setPage((p) => Math.min(totalPages - 1, p + 1));
          } else {
            setPage((p) => Math.max(0, p - 1));
          }
        }
      }

      dragXRef.current = 0;
      setDragX(0);
      isHorizontalRef.current = null;
    },
    [totalPages],
  );

  // ── Interactive progress bar ──
  const jumpToPageFromBar = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const relX = clientX - rect.left;
      const ratio = Math.max(0, Math.min(1, relX / rect.width));
      // direction: rtl → right side (ratio≈1) = page 0, left side (ratio≈0) = last page
      const targetPage = Math.round((1 - ratio) * (totalPages - 1));
      setPage(targetPage);
    },
    [totalPages],
  );

  const barDraggingRef = useRef(false);

  const onBarPointerDown = useCallback(
    (e: React.PointerEvent) => {
      barDraggingRef.current = true;
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture fails (e.g. synthetic events)
      }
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

  const onBarPointerUp = useCallback(() => {
    barDraggingRef.current = false;
  }, []);

  // ── Build full text ──
  const fullText = sections
    .map((s) => (readable ? s.readable : s.original))
    .join("\n\n\n");

  // ── Transform (only for text pages) ──
  const textPage = Math.min(page, textPages - 1);
  const baseTranslate = textPage * pageWidth;
  const dragOffset =
    isDragging && isHorizontalRef.current ? dragX * 0.35 : 0;

  const accentColor = readable
    ? "var(--color-accent-green)"
    : "var(--color-accent)";

  return (
    <div
      className="flex-1 flex flex-col min-h-0 animate-fade-up"
      style={{ padding: "12px 16px 16px" }}
    >
      {/* Page indicator */}
      <div
        className="text-center text-xs text-white/30 font-gothic"
        style={{ marginBottom: 8 }}
      >
        <span style={{ color: accentColor, fontWeight: 700 }}>
          {page + 1}
        </span>
        <span className="opacity-30" style={{ margin: "0 6px" }}>
          /
        </span>
        <span>{totalPages}</span>
      </div>

      {/* Card / reading area */}
      <div
        ref={cardRef}
        className="flex-1 min-h-0 rounded-2xl relative select-none"
        style={{
          background:
            "linear-gradient(145deg, rgba(35,33,30,0.95), rgba(25,24,22,0.98))",
          border: "1px solid rgba(255,255,255,0.06)",
          boxShadow:
            "0 4px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.03)",
          padding: "24px 20px",
          touchAction: "pan-y",
        }}
        onTouchStart={(e) => {
          isTouchRef.current = true;
          handleStart(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchMove={(e) =>
          handleMove(e.touches[0].clientX, e.touches[0].clientY)
        }
        onTouchEnd={(e) => {
          handleEnd(e.changedTouches[0].clientX);
          setTimeout(() => {
            isTouchRef.current = false;
          }, 300);
        }}
        onMouseDown={(e) => {
          if (isTouchRef.current) return;
          handleStart(e.clientX, e.clientY);
        }}
        onMouseMove={(e) => {
          if (isTouchRef.current) return;
          handleMove(e.clientX, e.clientY);
        }}
        onMouseUp={(e) => {
          if (isTouchRef.current) return;
          handleEnd(e.clientX);
        }}
        onMouseLeave={() => {
          if (isTouchRef.current) return;
          isDraggingRef.current = false;
          setIsDragging(false);
          setDragX(0);
        }}
      >
        {/* Paper texture */}
        <div
          className="absolute inset-0 pointer-events-none rounded-2xl"
          style={{
            background:
              "radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.02), transparent 70%)",
          }}
        />

        {/* Overflow container — text content */}
        <div
          ref={outerRef}
          style={{
            width: "100%",
            height: "100%",
            overflow: "hidden",
            position: "relative",
            opacity: showCompletion ? 0 : 1,
            transition: "opacity 0.3s ease",
            pointerEvents: showCompletion ? "none" : "auto",
          }}
        >
          <div
            ref={innerRef}
            key={`${readable}-${fontSize}`}
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              bottom: 0,
              writingMode: "vertical-rl",
              textOrientation: "mixed",
              whiteSpace: "pre-wrap",
              fontFamily: "var(--font-mincho), 'Shippori Mincho', serif",
              fontSize,
              lineHeight: 2.4,
              color: "rgba(255,255,255,0.78)",
              transform: `translateX(${baseTranslate + dragOffset}px)`,
              transition: isDragging
                ? "none"
                : "transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
            }}
          >
            {renderWithRuby(fullText)}
          </div>
        </div>

        {/* ── Completion overlay ── */}
        {showCompletion && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center animate-fade-up"
            style={{ padding: "32px 24px", zIndex: 5 }}
          >
            <div className="text-center" style={{ marginBottom: 28 }}>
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

            <div
              className="flex flex-col w-full"
              style={{ gap: 10, maxWidth: 320, marginBottom: 24 }}
            >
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
                この作品のパンチラインを見る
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

            {shuffledOtherWorks.length > 0 && (
              <div className="w-full" style={{ maxWidth: 320 }}>
                <div
                  className="font-gothic text-[12px] text-white/30"
                  style={{ marginBottom: 10 }}
                >
                  他の作品を読む
                </div>
                <div className="flex flex-col" style={{ gap: 8 }}>
                  {shuffledOtherWorks.map((w) => (
                    <Link
                      key={w.work_id}
                      href={`/work/${w.work_id}`}
                      className="flex items-center rounded-xl no-underline"
                      style={{
                        padding: "12px 14px",
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.04)",
                        gap: 12,
                      }}
                    >
                      <div
                        className="rounded-lg shrink-0"
                        style={{
                          width: 36,
                          height: 36,
                          background: `linear-gradient(135deg, ${w.gradient[0]}, ${w.gradient[1]})`,
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-mincho text-[13px] text-white/80 truncate">
                          {w.title}
                        </div>
                        <div className="font-gothic text-[10px] text-white/30">
                          {w.author}
                        </div>
                      </div>
                      <div className="font-gothic text-[10px] text-white/20 shrink-0">
                        約{w.reading_time_min}分
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Book spine shadow */}
        <div
          className="absolute top-0 right-0 bottom-0 w-[3px] pointer-events-none"
          style={{
            background:
              "linear-gradient(to left, rgba(0,0,0,0.2), transparent)",
          }}
        />

        {/* Tap hints */}
        {!showCompletion && (
          <div className="absolute bottom-4 left-0 right-0 flex justify-between pointer-events-none px-6">
            <span className="text-[10px] text-white/[0.06] font-gothic">
              {page < totalPages - 1 ? "次へ" : ""}
            </span>
            <span className="text-[10px] text-white/[0.06] font-gothic">
              {page > 0 ? "前へ" : ""}
            </span>
          </div>
        )}
      </div>

      {/* ── Interactive progress bar ── */}
      <div style={{ padding: "12px 8px 0" }}>
        <div className="flex items-center" style={{ gap: 12 }}>
          <span
            className="text-[10px] text-white/20 font-gothic"
            style={{ minWidth: 20, textAlign: "right" }}
          >
            {totalPages}
          </span>
          <div
            ref={progressBarRef}
            className="flex-1 rounded-full overflow-hidden cursor-pointer"
            style={{
              height: 16,
              background: "transparent",
              direction: "rtl",
              touchAction: "none",
            }}
            onPointerDown={onBarPointerDown}
            onPointerMove={onBarPointerMove}
            onPointerUp={onBarPointerUp}
            onPointerCancel={onBarPointerUp}
          >
            {/* Visual track */}
            <div
              className="w-full rounded-full overflow-hidden"
              style={{
                height: 2,
                marginTop: 7,
                background: "rgba(255,255,255,0.06)",
                pointerEvents: "none",
              }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${((page + 1) / totalPages) * 100}%`,
                  background: accentColor,
                  transition: barDraggingRef.current
                    ? "none"
                    : "width 0.4s ease",
                }}
              />
            </div>
          </div>
          <span
            className="text-[10px] text-white/20 font-gothic"
            style={{ minWidth: 20 }}
          >
            {page + 1}
          </span>
        </div>
      </div>
    </div>
  );
}
