/**
 * SNS でリンクを共有したときに出る画像（OG 画像）の共通部品。
 * サイトと同じく、白地に黒・明朝の太字。下に黒い線とロゴ。
 */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import { splitPhrases } from "@/lib/phrases";
import { LOGO_HEIGHT, LOGO_PATH, LOGO_WIDTH } from "@/lib/logo";

export const OG_SIZE = { width: 1200, height: 630 };

export const OG = {
  ground: "#ffffff",
  ink: "#111111",
  mute: "#6b6b68",
  line: "#e4e4e0",
  mincho: "Shippori Mincho",
  gothic: "Zen Kaku Gothic New",
} as const;

type Weight = 400 | 700 | 800;

/** Google Fonts から、使う文字だけを含んだフォントを取ってくる（失敗したら null） */
async function loadGoogleFont(family: string, weight: Weight, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url)).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
    if (!src) return null;
    const res = await fetch(src[1]);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

/** public/ の画像を data URI にする（なければ null） */
export async function loadPublicImage(path: string, mime = "image/png"): Promise<string | null> {
  try {
    const buf = await readFile(join(process.cwd(), "public", path.replace(/^\//, "")));
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * 一文を文節ごとの塊にして並べる。塊の途中では折り返さない（画面と同じ読みやすさ）。
 * 画像の描画は「単語の区切り」を知らないので、文節を一つずつ箱にして折り返させる。
 */
export function OgPhrases({
  text,
  fontSize,
  lineHeight = 1.5,
  maxWidth = 1000,
  marginTop = 0,
}: {
  text: string;
  fontSize: number;
  lineHeight?: number;
  maxWidth?: number;
  marginTop?: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", maxWidth, marginTop }}>
      {text.split("\n").map((line, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            flexWrap: "wrap",
            fontFamily: OG.mincho,
            fontWeight: 800,
            fontSize,
            lineHeight,
          }}
        >
          {splitPhrases(line).map((phrase, j) => (
            <span key={j} style={{ display: "flex" }}>
              {phrase}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

interface FrameOptions {
  /** 左上の小さな見出し（例: 作品・作家） */
  label?: string;
  /** 下の線の左に置く一行 */
  footer?: string;
  /** 真ん中の中身 */
  body: ReactNode;
  /** 中身に出てくる文字すべて（フォントの取り寄せに使う） */
  text: string;
}

/** 白地・黒文字の共通の枠で OG 画像を作る */
export async function ogImage({ label, footer, body, text }: FrameOptions): Promise<ImageResponse> {
  const chars = `${label ?? ""}${footer ?? ""}${text}ひとふみ0123456789`;
  const [minchoBold, gothicRegular, gothicBold] = await Promise.all([
    loadGoogleFont(OG.mincho, 800, chars),
    loadGoogleFont(OG.gothic, 400, chars),
    loadGoogleFont(OG.gothic, 700, chars),
  ]);

  const fonts = [
    minchoBold && { name: OG.mincho, data: minchoBold, weight: 800 as const, style: "normal" as const },
    gothicRegular && { name: OG.gothic, data: gothicRegular, weight: 400 as const, style: "normal" as const },
    gothicBold && { name: OG.gothic, data: gothicBold, weight: 700 as const, style: "normal" as const },
  ].filter((f): f is NonNullable<typeof f> => Boolean(f));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: OG.ground,
          color: OG.ink,
          padding: "60px 80px 52px",
          fontFamily: OG.gothic,
        }}
      >
        {label ? (
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: OG.mute }}>{label}</div>
        ) : null}

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>{body}</div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `3px solid ${OG.ink}`,
            paddingTop: 22,
          }}
        >
          <div style={{ display: "flex", fontSize: 26, color: OG.mute, maxWidth: 820 }}>{footer ?? ""}</div>
          <svg width={Math.round((LOGO_WIDTH / LOGO_HEIGHT) * 36)} height={36} viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}>
            <path d={LOGO_PATH} fill={OG.ink} />
          </svg>
        </div>
      </div>
    ),
    { ...OG_SIZE, ...(fonts.length > 0 ? { fonts } : {}) },
  );
}

/** 明朝の太字の大見出し */
export function OgHeadline({ children, size = 96 }: { children: ReactNode; size?: number }) {
  return (
    <div
      style={{
        display: "flex",
        fontFamily: OG.mincho,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1.25,
        letterSpacing: "0.01em",
      }}
    >
      {children}
    </div>
  );
}

/** 見出しの下の説明 */
export function OgSub({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", marginTop: 22, fontSize: 32, color: OG.mute, lineHeight: 1.5 }}>{children}</div>;
}

/** 題名などを並べた一行（「・」でつなぐのではなく、間をあけて並べる） */
export function OgList({ items }: { items: string[] }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", marginTop: 34, gap: "10px 30px", fontSize: 28, fontWeight: 700 }}>
      {items.map((t) => (
        <div key={t} style={{ display: "flex" }}>
          {t}
        </div>
      ))}
    </div>
  );
}
