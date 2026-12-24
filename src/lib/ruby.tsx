import React from "react";

/**
 * 本文のルビ。2 つの書き方がある。
 * - 「漢字（かな）」: かっこの直前に続く漢字 1〜15 字が親字（ルビのかかる字）
 * - 「｜親字（かな）」: ｜からかっこまでが親字（青空文庫の ｜親字《よみ》 と同じ）。
 *   親字の前にも漢字が続くとき（陸中｜上閉伊（かみへい））や、親字にかな・ヶ・々が入るとき
 *   （｜釣り鐘（つりがね）、｜戸山ヶ原（とやまがはら）、｜麗々（れいれい））に使う。｜は画面に出さない。
 * 後ろにルビの続かない｜（蟹工船の表の罫など）は、ふつうの字としてそのまま出す。
 * 例: "隴西（ろうさい）の李徴（りちょう）" →
 *   <ruby>隴西<rt>ろうさい</rt></ruby>の<ruby>李徴<rt>りちょう</rt></ruby>
 */

const KANJI = "\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF";
const READING = "ぁ-んァ-ヺー、・ゝゞヽヾ";
/** 1 つ目の組が「｜親字（よみ）」、2 つ目の組が「漢字（よみ）」 */
const RUBY_SOURCE = `｜([^｜（）\\n]{1,20})（([${READING}]+)）|([${KANJI}]{1,15})（([${READING}]+)）`;

export interface RubyGroup {
  /** 組の始まり（｜があれば｜の位置、なければ親字の始まり） */
  start: number;
  /** 親字の始まり */
  baseStart: number;
  /** 親字の終わり（＝読みのかっこの始まり） */
  baseEnd: number;
  /** 読みのかっこの終わり */
  end: number;
  base: string;
  reading: string;
}

/** 行の中のルビの組（renderWithRuby と visibleIndices はこれで数える） */
export function rubyGroups(text: string): RubyGroup[] {
  const out: RubyGroup[] = [];
  for (const m of text.matchAll(new RegExp(RUBY_SOURCE, "g"))) {
    const start = m.index ?? 0;
    const marked = m[1] != null;
    const base = marked ? m[1] : m[3];
    const reading = marked ? m[2] : m[4];
    const baseStart = start + (marked ? 1 : 0);
    out.push({ start, baseStart, baseEnd: baseStart + base.length, end: start + m[0].length, base, reading });
  }
  return out;
}

/**
 * テキスト中のルビを <ruby> タグに変換して JSX として返す。
 */
export function renderWithRuby(text: string): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  let lastIndex = 0;
  for (const g of rubyGroups(text)) {
    if (g.start > lastIndex) result.push(text.slice(lastIndex, g.start));
    result.push(
      <ruby key={g.start}>
        {g.base}
        <rt>{g.reading}</rt>
      </ruby>
    );
    lastIndex = g.end;
  }
  if (lastIndex < text.length) result.push(text.slice(lastIndex));
  return result;
}

/** 画面に見えている字（ルビの読みと｜を除く）が、元の文字列のどこにあるか。offset は位置に足す数 */
export function visibleIndices(text: string, offset = 0): number[] {
  const out: number[] = [];
  let i = 0;
  for (const g of rubyGroups(text)) {
    for (; i < g.start; i++) out.push(offset + i);
    for (i = g.baseStart; i < g.baseEnd; i++) out.push(offset + i);
    i = g.end;
  }
  for (; i < text.length; i++) out.push(offset + i);
  return out;
}

/** 画面に見えている字だけにする（ルビの読みと｜を除く） */
export function stripRuby(text: string): string {
  return visibleIndices(text).map((i) => text[i]).join("");
}

/**
 * ルビの｜だけを外す（読みのかっこは残す）。ルビを付けずに本文をそのまま見せるところ（書き出しの一文など）に使う。
 */
export function dropRubyMarks(text: string): string {
  if (!text.includes("｜")) return text;
  let out = "";
  let i = 0;
  for (const g of rubyGroups(text)) {
    if (g.start === g.baseStart) continue;
    out += text.slice(i, g.start);
    i = g.baseStart;
  }
  return out + text.slice(i);
}

/**
 * dropRubyMarks(line) の i 字目が、line の何字目か（長さは dropRubyMarks(line).length + 1。最後は line.length）。
 * ｜を足す前の本文で覚えた位置（栞・付箋）を、｜を足した本文の位置に直すのに使う
 */
export function unmarkedIndex(line: string): number[] {
  const drop = new Set<number>();
  if (line.includes("｜")) for (const g of rubyGroups(line)) if (g.start < g.baseStart) drop.add(g.start);
  const map: number[] = [];
  for (let i = 0; i < line.length; i++) if (!drop.has(i)) map.push(i);
  map.push(line.length);
  return map;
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
