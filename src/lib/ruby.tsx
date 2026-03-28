import React from "react";

/**
 * テキスト中の「漢字（かな）」パターンを <ruby> タグに変換して JSX として返す。
 * 例: "隴西（ろうさい）の李徴（りちょう）" →
 *   <ruby>隴西<rt>ろうさい</rt></ruby>の<ruby>李徴<rt>りちょう</rt></ruby>
 */
export function renderWithRuby(text: string): React.ReactNode[] {
  // Pattern: 1+ kanji/CJK characters followed by （hiragana/katakana）
  const rubyPattern =
    /([\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]{1,15})（([ぁ-んァ-ヶー、・]+)）/g;

  const result: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = rubyPattern.exec(text)) !== null) {
    // Add text before this match
    if (match.index > lastIndex) {
      result.push(text.slice(lastIndex, match.index));
    }

    const kanji = match[1];
    const reading = match[2];

    result.push(
      <ruby key={match.index}>
        {kanji}
        <rt>{reading}</rt>
      </ruby>
    );

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < text.length) {
    result.push(text.slice(lastIndex));
  }

  return result;
}

/**
 * 複数行テキストを行ごとに分割し、各行にルビ変換を適用する。
 */
export function renderLinesWithRuby(
  text: string,
  lineRenderer: (content: React.ReactNode[], lineIndex: number) => React.ReactNode
): React.ReactNode[] {
  return text.split("\n").map((line, i) => lineRenderer(renderWithRuby(line), i));
}
