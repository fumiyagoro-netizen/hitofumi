"use client";

import { useState, useRef, useCallback, useEffect } from "react";

interface Props {
  page: number;
  totalPages: number;
  onNext: () => void;
  onPrev: () => void;
  children: React.ReactNode;
}

/**
 * 紙の本を優しくめくるようなページ送りコンポーネント。
 * - 左→右スワイプ: 次ページ（日本の本の形式）
 * - 右→左スワイプ: 前ページ
 * - タップ: 左半分=次、右半分=前
 */
export default function PageFlip({ page, totalPages, onNext, onPrev, children }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flipAnim, setFlipAnim] = useState<"next" | "prev" | null>(null);
  const [entering, setEntering] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const isHorizontalSwipe = useRef<boolean | null>(null);

  const THRESHOLD = 50;

  const handleStart = useCallback((clientX: number, clientY: number) => {
    startX.current = clientX;
    startY.current = clientY;
    isHorizontalSwipe.current = null;
    setIsDragging(true);
    setDragX(0);
  }, []);

  const handleMove = useCallback((clientX: number, clientY: number) => {
    if (!isDragging) return;

    const dx = clientX - startX.current;
    const dy = clientY - startY.current;

    if (isHorizontalSwipe.current === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      isHorizontalSwipe.current = Math.abs(dx) > Math.abs(dy);
    }

    if (isHorizontalSwipe.current) {
      setDragX(dx);
    }
  }, [isDragging]);

  const handleEnd = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);

    if (isHorizontalSwipe.current) {
      if (dragX > THRESHOLD && page < totalPages - 1) {
        triggerFlip("next");
      } else if (dragX < -THRESHOLD && page > 0) {
        triggerFlip("prev");
      }
    }

    setDragX(0);
    isHorizontalSwipe.current = null;
  }, [isDragging, dragX, page, totalPages]);

  const triggerFlip = useCallback((dir: "next" | "prev") => {
    setFlipAnim(dir);
    // Gentle exit: page lifts and floats away
    setTimeout(() => {
      if (dir === "next") onNext();
      else onPrev();
      setFlipAnim(null);
      // Soft entrance for new page
      setEntering(true);
      setTimeout(() => setEntering(false), 500);
    }, 450);
  }, [onNext, onPrev]);

  const handleTap = useCallback((clientX: number) => {
    if (Math.abs(dragX) > 5) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = clientX - rect.left;
    const half = rect.width / 2;

    if (relX < half && page < totalPages - 1) {
      triggerFlip("next");
    } else if (relX >= half && page > 0) {
      triggerFlip("prev");
    }
  }, [dragX, page, totalPages, triggerFlip]);

  // Touch events
  const onTouchStart = useCallback((e: React.TouchEvent) => {
    handleStart(e.touches[0].clientX, e.touches[0].clientY);
  }, [handleStart]);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    handleMove(e.touches[0].clientX, e.touches[0].clientY);
  }, [handleMove]);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    const touch = e.changedTouches[0];
    if (Math.abs(dragX) <= 5 && isHorizontalSwipe.current === null) {
      handleTap(touch.clientX);
    }
    handleEnd();
  }, [handleEnd, handleTap, dragX]);

  // Mouse events (for desktop)
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    handleStart(e.clientX, e.clientY);
  }, [handleStart]);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    handleMove(e.clientX, e.clientY);
  }, [handleMove]);

  const onMouseUp = useCallback((e: React.MouseEvent) => {
    if (Math.abs(dragX) <= 5 && isHorizontalSwipe.current === null) {
      handleTap(e.clientX);
    }
    handleEnd();
  }, [handleEnd, handleTap, dragX]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && page < totalPages - 1) triggerFlip("next");
      if (e.key === "ArrowRight" && page > 0) triggerFlip("prev");
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [page, totalPages, triggerFlip]);

  // Gentle page style — soft rotation, scale lift, and shadow
  const getPageStyle = (): React.CSSProperties => {
    // Exit animation: page gently lifts and turns
    if (flipAnim === "next") {
      return {
        transform: "perspective(1800px) rotateY(-25deg) scale(0.96) translateX(30px)",
        transformOrigin: "left center",
        opacity: 0,
        filter: "blur(1px)",
        transition: "transform 0.45s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.4s ease-out, filter 0.4s ease-out",
      };
    }
    if (flipAnim === "prev") {
      return {
        transform: "perspective(1800px) rotateY(25deg) scale(0.96) translateX(-30px)",
        transformOrigin: "right center",
        opacity: 0,
        filter: "blur(1px)",
        transition: "transform 0.45s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.4s ease-out, filter 0.4s ease-out",
      };
    }

    // Entering: new page settles in gently
    if (entering) {
      return {
        transform: "perspective(1800px) rotateY(0deg) scale(1)",
        opacity: 1,
        filter: "blur(0px)",
        transition: "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.45s ease-out, filter 0.4s ease-out",
      };
    }

    // Dragging: subtle paper lift with soft rotation
    if (isDragging && isHorizontalSwipe.current && Math.abs(dragX) > 5) {
      const progress = Math.min(Math.abs(dragX) / 250, 1);
      const angle = dragX > 0 ? -progress * 8 : progress * 8;
      const lift = 1 + progress * 0.015;
      const translateX = dragX * 0.1;
      const shadowOpacity = progress * 0.12;
      return {
        transform: `perspective(1800px) rotateY(${angle}deg) scale(${lift}) translateX(${translateX}px)`,
        transformOrigin: dragX > 0 ? "left center" : "right center",
        boxShadow: `0 ${8 + progress * 16}px ${24 + progress * 24}px rgba(0,0,0,${shadowOpacity})`,
        transition: "none",
      };
    }

    // Resting state
    return {
      transform: "perspective(1800px) rotateY(0deg) scale(1)",
      transition: "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s ease, filter 0.3s ease, box-shadow 0.4s ease",
      opacity: 1,
      filter: "blur(0px)",
    };
  };

  // Soft shadow that follows the drag
  const getShadowStyle = (): React.CSSProperties | null => {
    if (!isDragging || !isHorizontalSwipe.current || Math.abs(dragX) <= 10) return null;
    const progress = Math.min(Math.abs(dragX) / 250, 1);
    const opacity = progress * 0.08;
    return {
      background: dragX > 0
        ? `linear-gradient(to right, rgba(0,0,0,${opacity}), transparent 40%)`
        : `linear-gradient(to left, rgba(0,0,0,${opacity}), transparent 40%)`,
      zIndex: 2,
    };
  };

  const shadowStyle = getShadowStyle();

  return (
    <div
      ref={containerRef}
      className="relative w-full flex-1 select-none flex flex-col min-h-0"
      style={{ touchAction: "pan-y" }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={handleEnd}
    >
      {/* Soft page shadow during drag */}
      {shadowStyle && (
        <div
          className="absolute inset-0 pointer-events-none rounded-2xl"
          style={shadowStyle}
        />
      )}

      {/* Content with gentle page flip effect */}
      <div className="flex-1 min-h-0" style={getPageStyle()}>
        {children}
      </div>

      {/* Tap zone indicators */}
      <div className="absolute bottom-3 left-0 right-0 flex justify-between pointer-events-none" style={{ padding: "0 20px" }}>
        <span className="text-[10px] text-white/[0.08] font-gothic">
          {page < totalPages - 1 ? "タップで次へ" : ""}
        </span>
        <span className="text-[10px] text-white/[0.08] font-gothic">
          {page > 0 ? "タップで前へ" : ""}
        </span>
      </div>
    </div>
  );
}
