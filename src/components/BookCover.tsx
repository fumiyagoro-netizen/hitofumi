"use client";

/**
 * BookCover — 本の表紙を模した再利用コンポーネント
 *
 * 背表紙の影、小口（ページ端）のエッジ、箔押しのような光沢で
 * グラデーションカードに「本」としての実体感を与える。
 *
 * サイズバリエーション:
 *   "sm"    — 作品一覧のサムネイル (44×60)
 *   "md"    — ホームの作品棚 (120×170)
 *   "lg"    — 作品詳細ヒーロー (full width)
 *   "shelf" — 続きを読む棚 (140×100, 横長)
 */

import type { ReactNode } from "react";

type Size = "sm" | "md" | "lg" | "shelf";

interface Props {
  gradient: [string, string];
  size?: Size;
  children?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const sizeMap: Record<Size, { width?: number; height?: number; radius: number; spine: number; pages: number }> = {
  sm:    { width: 44,  height: 60,  radius: 5,  spine: 3, pages: 2 },
  md:    { width: 110, height: 160, radius: 10, spine: 5, pages: 3 },
  lg:    { radius: 12, spine: 6, pages: 4 },
  shelf: { width: 140, height: 100, radius: 12, spine: 4, pages: 3 },
};

export default function BookCover({ gradient, size = "md", children, className = "", style }: Props) {
  const s = sizeMap[size];
  const isLg = size === "lg";

  return (
    <div
      className={`relative shrink-0 overflow-hidden ${className}`}
      style={{
        width: s.width,
        height: s.height,
        borderRadius: s.radius,
        ...style,
      }}
    >
      {/* Main cover gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(160deg, ${gradient[0]}, ${gradient[1]})`,
        }}
      />

      {/* Subtle noise texture for paper feel */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
          opacity: 0.03,
          mixBlendMode: "overlay",
        }}
      />

      {/* Top-left light reflection (foil-like sheen) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isLg
            ? "radial-gradient(ellipse at 25% 15%, rgba(255,255,255,0.12), transparent 55%)"
            : "radial-gradient(ellipse at 20% 10%, rgba(255,255,255,0.15), transparent 60%)",
        }}
      />

      {/* Bottom darkness for text legibility */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.1) 45%, transparent 70%)",
        }}
      />

      {/* 墨の飛沫パターン — 書道・文学のイメージ */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: isLg ? 0.06 : size === "sm" ? 0.04 : 0.055,
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Ccircle cx='20' cy='30' r='2.5' fill='white'/%3E%3Ccircle cx='85' cy='12' r='1.2' fill='white'/%3E%3Ccircle cx='150' cy='45' r='3' fill='white'/%3E%3Ccircle cx='45' cy='80' r='1.8' fill='white'/%3E%3Ccircle cx='170' cy='90' r='1' fill='white'/%3E%3Ccircle cx='110' cy='70' r='2.2' fill='white'/%3E%3Ccircle cx='30' cy='140' r='1.5' fill='white'/%3E%3Ccircle cx='75' cy='160' r='2.8' fill='white'/%3E%3Ccircle cx='130' cy='130' r='1.3' fill='white'/%3E%3Ccircle cx='180' cy='155' r='2' fill='white'/%3E%3Ccircle cx='60' cy='20' r='0.8' fill='white'/%3E%3Ccircle cx='140' cy='175' r='1.6' fill='white'/%3E%3Ccircle cx='95' cy='110' r='0.9' fill='white'/%3E%3Ccircle cx='15' cy='185' r='2.3' fill='white'/%3E%3Ccircle cx='165' cy='10' r='1.4' fill='white'/%3E%3Cellipse cx='50' cy='55' rx='4' ry='1.5' transform='rotate(-25 50 55)' fill='white'/%3E%3Cellipse cx='120' cy='25' rx='3' ry='1' transform='rotate(15 120 25)' fill='white'/%3E%3Cellipse cx='160' cy='120' rx='3.5' ry='1.2' transform='rotate(-40 160 120)' fill='white'/%3E%3Cellipse cx='35' cy='110' rx='2.5' ry='0.8' transform='rotate(30 35 110)' fill='white'/%3E%3Cellipse cx='90' cy='180' rx='3.2' ry='1.1' transform='rotate(-10 90 180)' fill='white'/%3E%3C/svg%3E")`,
          backgroundSize: isLg ? "200px" : size === "sm" ? "80px" : "120px",
        }}
      />

      {/* Spine shadow (left edge) — the book's binding */}
      <div
        className="absolute top-0 bottom-0 left-0 pointer-events-none"
        style={{
          width: s.spine,
          background: "linear-gradient(to right, rgba(0,0,0,0.35), rgba(0,0,0,0.08) 60%, transparent)",
        }}
      />
      {/* 和綴じの糸模様 — spine上に伝統的な製本モチーフ */}
      {s.spine >= 4 && (
        <div className="absolute top-0 bottom-0 pointer-events-none" style={{ left: 0, width: s.spine + 2 }}>
          {/* 糸の縦線 */}
          <div
            className="absolute top-0 bottom-0"
            style={{
              left: Math.floor(s.spine / 2),
              width: 1,
              background: "rgba(255,255,255,0.08)",
            }}
          />
          {/* 糸の横結び — 等間隔の短い横線 */}
          {[0.18, 0.38, 0.58, 0.78].map((pos) => (
            <div
              key={pos}
              className="absolute"
              style={{
                top: `${pos * 100}%`,
                left: Math.max(0, Math.floor(s.spine / 2) - 2),
                width: 5,
                height: 1,
                background: "rgba(255,255,255,0.1)",
              }}
            />
          ))}
        </div>
      )}
      {/* Spine highlight line */}
      <div
        className="absolute top-0 bottom-0 pointer-events-none"
        style={{
          left: s.spine,
          width: 1,
          background: "rgba(255,255,255,0.06)",
        }}
      />

      {/* Page edges (right side) — layered paper effect */}
      <div
        className="absolute top-[2px] bottom-[2px] pointer-events-none"
        style={{
          right: 0,
          width: s.pages,
          background: "linear-gradient(to left, rgba(255,255,255,0.08), rgba(255,255,255,0.03) 40%, transparent)",
          borderRadius: `0 ${Math.max(1, s.radius - 1)}px ${Math.max(1, s.radius - 1)}px 0`,
        }}
      />
      {/* Individual page lines */}
      {s.pages >= 3 && (
        <>
          <div
            className="absolute top-[3px] bottom-[3px] pointer-events-none"
            style={{ right: 1, width: 1, background: "rgba(255,255,255,0.04)" }}
          />
          <div
            className="absolute top-[4px] bottom-[4px] pointer-events-none"
            style={{ right: 3, width: 1, background: "rgba(255,255,255,0.02)" }}
          />
        </>
      )}

      {/* Bottom edge shadow (book sitting on surface) */}
      <div
        className="absolute left-[2px] right-[2px] bottom-0 pointer-events-none"
        style={{
          height: 2,
          background: "linear-gradient(to top, rgba(0,0,0,0.2), transparent)",
          borderRadius: `0 0 ${s.radius}px ${s.radius}px`,
        }}
      />

      {/* Content slot */}
      <div className="relative z-[1] h-full flex flex-col justify-end">
        {children}
      </div>
    </div>
  );
}
