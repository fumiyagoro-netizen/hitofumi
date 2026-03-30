"use client";

import { useCallback, useRef, useEffect } from "react";
import type { Punchline, WorkMeta } from "@/types/content";

interface ShareCardProps {
  punchline: Punchline;
  work: WorkMeta;
  onReady?: (canvas: HTMLCanvasElement) => void;
}

function drawShareCard(
  canvas: HTMLCanvasElement,
  punchline: Punchline,
  work: WorkMeta
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = 1080;
  const H = 1080;
  canvas.width = W;
  canvas.height = H;

  // Gradient background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, punchline.gradient[0]);
  grad.addColorStop(1, punchline.gradient[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle radial glow overlay
  const radial = ctx.createRadialGradient(
    W * 0.3,
    H * 0.2,
    0,
    W * 0.3,
    H * 0.2,
    W * 0.6
  );
  radial.addColorStop(0, "rgba(255,255,255,0.08)");
  radial.addColorStop(1, "transparent");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  // Opening quote mark
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.font = "120px serif";
  ctx.textAlign = "center";
  ctx.fillText("\u201C", W / 2, 220);

  // Punchline text - word wrap
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 48px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lines = wrapText(ctx, punchline.text, W - 160, 48);
  const lineHeight = 80;
  const totalTextHeight = lines.length * lineHeight;
  const textStartY = (H / 2) - (totalTextHeight / 2) + 20;

  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, textStartY + i * lineHeight);
  });

  // Author and work info
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "28px sans-serif";
  ctx.textAlign = "center";
  const authorText = `${work.author}\u300C${work.title}\u300D`;
  ctx.fillText(authorText, W / 2, textStartY + totalTextHeight + 40);

  // Branding watermark - bottom right
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.font = "24px sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("\u3072\u3068\u3075\u307F", W - 48, H - 48);

  // Thin border
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, W - 64, H - 64);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  _fontSize: number
): string[] {
  // First split on explicit newlines
  const paragraphs = text.split("\n");
  const result: string[] = [];

  for (const paragraph of paragraphs) {
    const chars = Array.from(paragraph);
    let currentLine = "";

    for (const char of chars) {
      const testLine = currentLine + char;
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && currentLine.length > 0) {
        result.push(currentLine);
        currentLine = char;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) {
      result.push(currentLine);
    }
  }

  return result;
}

export default function ShareCard({ punchline, work, onReady }: ShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawShareCard(canvas, punchline, work);
    if (onReady) onReady(canvas);
  }, [punchline, work, onReady]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: "100%",
        height: "auto",
        borderRadius: 12,
        display: "block",
      }}
    />
  );
}

export async function shareAsImage(
  canvas: HTMLCanvasElement,
  punchline: Punchline,
  work: WorkMeta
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
