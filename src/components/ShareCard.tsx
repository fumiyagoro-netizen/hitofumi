"use client";

import { useRef, useEffect } from "react";
import type { Punchline, WorkMeta } from "@/types/content";

/** シェアに使うのは一文の本文と作品名・作者名だけ */
type SharePunchline = Pick<Punchline, "id" | "text">;
type ShareWork = Pick<WorkMeta, "title" | "author">;
import { splitPhrases } from "@/lib/phrases";
import { LOGO_HEIGHT, LOGO_PATH, LOGO_WIDTH } from "@/lib/logo";

interface ShareCardProps {
  punchline: SharePunchline;
  work: ShareWork;
  onReady?: (canvas: HTMLCanvasElement) => void;
}

/** next/font が読み込んだ書体名（CSS 変数から）。読めなければ汎用の書体 */
function fontFamily(varName: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

/** 白地に黒の明朝で一文を組む。左揃え、文節で改行（サイトの一文と同じ組み） */
function drawShareCard(
  canvas: HTMLCanvasElement,
  punchline: SharePunchline,
  work: ShareWork,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = 1080;
  const H = 1080;
  const PAD = 96;
  canvas.width = W;
  canvas.height = H;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  const mincho = fontFamily("--ff-mincho", "serif");
  const gothic = fontFamily("--ff-gothic", "sans-serif");

  // 字の大きさは一文の長さで5段階（サイトの一文ページと同じ考え方）
  const len = Array.from(punchline.text).length;
  const size = len <= 20 ? 76 : len <= 36 ? 64 : len <= 60 ? 54 : len <= 90 ? 48 : 40;
  const lineHeight = Math.round(size * 1.55);

  ctx.fillStyle = "#111111";
  ctx.font = `800 ${size}px ${mincho}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  const lines = wrapByPhrases(ctx, punchline.text, W - PAD * 2);
  const blockH = lines.length * lineHeight;
  const footerTop = H - PAD - 64;
  const top = Math.max(PAD + 40, (footerTop - blockH) / 2 + 10);
  lines.forEach((line, i) => {
    ctx.fillText(line, PAD, top + (i + 1) * lineHeight - (lineHeight - size) / 2 - size * 0.12);
  });

  // 下: 罫・作者『作品』・ロゴ
  ctx.fillStyle = "#111111";
  ctx.fillRect(PAD, footerTop, W - PAD * 2, 3);

  ctx.font = `500 30px ${gothic}`;
  ctx.fillStyle = "#6b6b68";
  ctx.textBaseline = "top";
  ctx.fillText(`${work.author}『${work.title}』`, PAD, footerTop + 30, W - PAD * 2 - 220);

  // ロゴ（輪郭のパス）を右下に
  const logoH = 34;
  const scale = logoH / LOGO_HEIGHT;
  ctx.save();
  ctx.translate(W - PAD - LOGO_WIDTH * scale, footerTop + 30);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#111111";
  ctx.fill(new Path2D(LOGO_PATH));
  ctx.restore();
}

/** 文節のまとまりで行を組む。1行に入らないまとまりだけ字単位で折る */
function wrapByPhrases(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const group of splitPhrases(paragraph)) {
      if (ctx.measureText(line + group).width <= maxWidth) {
        line += group;
        continue;
      }
      if (line) result.push(line);
      line = "";
      if (ctx.measureText(group).width <= maxWidth) {
        line = group;
        continue;
      }
      for (const ch of Array.from(group)) {
        if (ctx.measureText(line + ch).width > maxWidth && line) {
          result.push(line);
          line = ch;
        } else {
          line += ch;
        }
      }
    }
    if (line) result.push(line);
  }
  return result;
}

export default function ShareCard({ punchline, work, onReady }: ShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    // 書体が読み込まれてから描き直す（先に描くと汎用の書体になる）
    const fontsReady = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve();
    drawShareCard(canvas, punchline, work);
    fontsReady.then(() => {
      if (cancelled) return;
      drawShareCard(canvas, punchline, work);
      onReady?.(canvas);
    });
    return () => {
      cancelled = true;
    };
  }, [punchline, work, onReady]);

  return <canvas ref={canvasRef} className="block h-auto w-full" aria-label="シェア用の画像" />;
}

export async function shareAsImage(
  canvas: HTMLCanvasElement,
  punchline: SharePunchline,
  work: ShareWork
): Promise<"shared" | "downloaded" | "error"> {
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        resolve("error");
        return;
      }

      const file = new File([blob], "hitofumi-share.png", {
        type: "image/png",
      });

      // Try Web Share API with file support
      if (
        typeof navigator !== "undefined" &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            title: "\u3072\u3068\u3075\u307F",
            text: `\u300C${punchline.text}\u300D\u2500\u2500 ${work.author}\u300E${work.title}\u300F\n\n#\u3072\u3068\u3075\u307F #\u6587\u5B66`,
          });
          resolve("shared");
          return;
        } catch {
          // User cancelled or error, fall through to download
        }
      }

      // Fallback: download the image
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "hitofumi-share.png";
      a.click();
      URL.revokeObjectURL(url);
      resolve("downloaded");
    }, "image/png");
  });
}
