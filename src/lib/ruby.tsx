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

/** renderWithRuby と同じ決まりで見つけたルビの組（漢字の始まり・漢字の終わり・読みの終わり） */
export function rubyGroups(text: string): { start: number; baseEnd: number; end: number }[] {
  const rubyPattern =
    /([一-鿿㐀-䶿豈-﫿]{1,15})（([ぁ-んァ-ヶー、・]+)）/g;
  const out: { start: number; baseEnd: number; end: number }[] = [];
  let match: RegExpExecArray | null;
  while ((match = rubyPattern.exec(text)) !== null) {
    out.push({ start: match.index, baseEnd: match.index + match[1].length, end: match.index + match[0].length });
  }
  return out;
}

/** 画面に見えている字（ルビの読みを除く）が、元の文字列のどこにあるか。offset は位置に足す数 */
export function visibleIndices(text: string, offset = 0): number[] {
  const out: number[] = [];
  let i = 0;
  for (const g of rubyGroups(text)) {
    for (; i < g.start; i++) out.push(offset + i);
    for (i = g.start; i < g.baseEnd; i++) out.push(offset + i);
    i = g.end;
  }
  for (; i < text.length; i++) out.push(offset + i);
  return out;
}

/** 画面に見えている字だけにする（ルビの読みを除く） */
export function stripRuby(text: string): string {
  return visibleIndices(text).map((i) => text[i]).join("");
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
