import type { CSSProperties } from "react";

/**
 * フォント比較ページだけで使う書体（サイト全体では読み込まない）。
 * next/font/google で読むと、Google の返す住所の形が変わったときに、このページのためにサイト全体の
 * 組み立てが止まる（2026-12-30 に Murecho で起きた）。ここでは開いた人の画面で直に読み込む。
 */
const FONTS =
  "https://fonts.googleapis.com/css2?family=Klee+One:wght@400;600&family=M+PLUS+Rounded+1c:wght@400;500;700&family=Murecho:wght@400;500;700&family=Zen+Maru+Gothic:wght@400;500;700&display=swap";

const vars = {
  "--font-klee": "'Klee One'",
  "--font-zen-maru": "'Zen Maru Gothic'",
  "--font-mplus-rounded": "'M PLUS Rounded 1c'",
  "--font-murecho": "'Murecho'",
} as CSSProperties;

export default function FontTestLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={vars}>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      {children}
    </div>
  );
}
