import React, { Fragment } from "react";
import type { Bookmark } from "@/lib/storage";
import { renderWithRuby } from "@/lib/ruby";

/**
 * 本文の印: 読者が貼った付箋（黄色い下地）と、作品の一文の位置。
 * 一文は本文に線を引かず、一覧から飛ぶときの行き先として位置だけを持つ（飛んだときに一瞬光らせる）。
 * 一文は「読みやすく」の文から選ばれているので、空白・記号・ルビの違いを無視して探す。
 * 原文で読んでいてそのままでは見つからない一文は、「読みやすく」の同じ行に当たる原文の行から、
 * 句読点で区切ったまとまりのうち一文にいちばん似ている部分に印をつける（似ていなければつけない）。
 */

export type MarkKind = "pl" | "bm";

export interface MarkRange {
  start: number;
  end: number;
  kind: MarkKind;
  id: string;
}

/** 行ごとの印（行の番号 → 印） */
export type LineMarks = Map<number, MarkRange[]>;

const RUBY = /（[ぁ-んァ-ヶー、・]+）/y;
/** 一文を探すときに無視する字（空白・かぎかっこ・句読点など） */
const LOOSE_SKIP = /[\s　「」『』（）()、。，．,.！？!?…―ー—・]/;
/** 一文の前後に付けてよい字 */
const OPEN = /[「『（(]/;
const CLOSE = /[、。！？!?」』）)…―]/;

/** ルビ（と、loose なら記号）を除いた字と、元の文での位置 */
function normalizeWithMap(line: string, loose: boolean): { text: string; map: number[] } {
  let text = "";
  const map: number[] = [];
  for (let i = 0; i < line.length; i++) {
    RUBY.lastIndex = i;
    const m = RUBY.exec(line);
    if (m) {
      i += m[0].length - 1;
      continue;
    }
    const c = line[i];
    if (loose && LOOSE_SKIP.test(c)) continue;
    text += c;
    map.push(i);
  }
  return { text, map };
}

function normalize(text: string, loose: boolean): string {
  return normalizeWithMap(text, loose).text;
}

/** 見つかった範囲を広げる: 直後のルビは一緒に。loose なら句読点・閉じかっこまで、開きかっこから */
function widen(line: string, start: number, end: number, loose: boolean): { start: number; end: number } {
  RUBY.lastIndex = end;
  const ruby = RUBY.exec(line);
  if (ruby) end += ruby[0].length;
  if (loose) {
    while (end < line.length && CLOSE.test(line[end])) end++;
    if (start > 0 && OPEN.test(line[start - 1])) start--;
  }
  return { start, end };
}

/** 行の中で needle が見つかった範囲（元の文の位置）。見つからなければ null */
function locate(line: string, norm: { text: string; map: number[] }, needle: string, loose: boolean): { start: number; end: number } | null {
  if (needle.length < 2) return null;
  const idx = norm.text.indexOf(needle);
  if (idx < 0) return null;
  return widen(line, norm.map[idx], norm.map[idx + needle.length - 1] + 1, loose);
}

/** 章の本文の行をつないだもの（記号・ルビを除いた字と、その字がある行と行の中の位置） */
interface JoinedText {
  text: string;
  lineOf: number[];
  posOf: number[];
}

function joinLines(lines: string[]): JoinedText {
  let text = "";
  const lineOf: number[] = [];
  const posOf: number[] = [];
  lines.forEach((line, li) => {
    const n = normalizeWithMap(line, true);
    text += n.text;
    for (const p of n.map) {
      lineOf.push(li);
      posOf.push(p);
    }
  });
  return { text, lineOf, posOf };
}

/** 一文が行をまたぐときに、印をつけてよい行の数の上限 */
const MAX_SPAN_LINES = 12;

/** 行をまたいで見つかった一文に、行ごとの印をつける */
function markAcrossLines(marks: LineMarks, lines: string[], joined: JoinedText, idx: number, length: number, id: string) {
  const first = joined.lineOf[idx];
  const last = joined.lineOf[idx + length - 1];
  for (let li = first; li <= last; li++) {
    const line = lines[li];
    if (!line) continue;
    let start = li === first ? joined.posOf[idx] : 0;
    const end = li === last ? joined.posOf[idx + length - 1] + 1 : line.length;
    // 行頭の字下げは含めない
    while (start < end && /[\s　]/.test(line[start])) start++;
    if (start >= end) continue;
    pushMark(marks, li, { ...widen(line, start, end, true), kind: "pl", id });
  }
}

/** 2 文字ずつの組（数つき） */
function bigrams(text: string): Map<string, number> {
  const m = new Map<string, number>();
  for (let i = 0; i < text.length - 1; i++) {
    const b = text.slice(i, i + 2);
    m.set(b, (m.get(b) ?? 0) + 1);
  }
  return m;
}

/** 似ている度合い（0〜1）。2 文字ずつの組がどれだけ重なるか */
function similarity(a: Map<string, number>, aCount: number, text: string): number {
  const b = bigrams(text);
  let bCount = 0;
  let inter = 0;
  for (const [k, v] of b) {
    bCount += v;
    inter += Math.min(v, a.get(k) ?? 0);
  }
  return aCount + bCount > 0 ? (2 * inter) / (aCount + bCount) : 0;
}

/** これ以上似ていれば同じ文とみなす（全作品の例を目で確かめて決めた値） */
const ALIGN_MIN = 0.55;
/** 行の位置の比率から見当をつけた行のまわりを、全体の行数のこの割合だけ探す */
const ALIGN_REACH = 0.03;
/** 見当をつけた行のまわり（同じ行番号の前後 2 行より遠い）で採る似ている度合いの下限 */
const ALIGN_MIN_FAR = 0.65;
/** まとまりの区切り（この字のあとで始まり・終わる） */
const CLAUSE_END = "、。！？!?」』　 ―…";
const CLAUSE_OPEN = "「『";

interface ClauseRange {
  start: number;
  end: number;
  score: number;
}

/** 原文の行の中で、一文（needle）にいちばん似ている句読点区切りの範囲 */
function bestClauseRange(line: string, needle: string): ClauseRange | null {
  // ルビの中は区切りにしない
  const inRuby = new Uint8Array(line.length + 1);
  for (const m of line.matchAll(/（[ぁ-んァ-ヶー、・]+）/g)) {
    for (let i = m.index + 1; i < m.index + m[0].length; i++) inRuby[i] = 1;
  }
  const starts = [0];
  const ends: number[] = [];
  for (let i = 0; i < line.length; i++) {
    if (inRuby[i]) continue;
    const c = line[i];
    if (CLAUSE_END.includes(c)) {
      starts.push(i + 1);
      ends.push(i + 1);
    } else if (CLAUSE_OPEN.includes(c)) {
      starts.push(i + 1);
    }
  }
  ends.push(line.length);

  // 行を一度だけ整えて、区切りの位置を整えたあとの位置に直す
  const norm = normalizeWithMap(line, true);
  const before = new Int32Array(line.length + 1);
  for (let i = 0, k = 0; i <= line.length; i++) {
    while (k < norm.map.length && norm.map[k] < i) k++;
    before[i] = k;
  }
  const minLen = needle.length * 0.6;
  const maxLen = needle.length * 1.6;

  const a = bigrams(needle);
  let aCount = 0;
  for (const v of a.values()) aCount += v;
  let best: ClauseRange | null = null;
  for (const st of starts) {
    const ns = before[st];
    // ends は前から順に並んでいる: 短すぎるものは飛ばし、長すぎたら止める
    for (const en of ends) {
      if (en <= st) continue;
      const len = before[en] - ns;
      if (len < minLen) continue;
      if (len > maxLen) break;
      const score = similarity(a, aCount, norm.text.slice(ns, before[en]));
      if (!best || score > best.score) best = { start: st, end: en, score };
    }
  }
  if (!best) return null;
  // 前の空白・ダッシュは含めない
  while (best.start < best.end && /[\s　―]/.test(line[best.start])) best.start++;
  return best;
}

function pushMark(marks: LineMarks, li: number, mark: MarkRange) {
  const list = marks.get(li);
  if (list) list.push(mark);
  else marks.set(li, [mark]);
}

/**
 * 作品の全部の章について、一文と付箋の位置を探す。
 * 一文は作品の中で最初に見つかった1か所だけ（章の割り当ては当てにならないので全章を探す）。
 */
export function computeWorkMarks(
  texts: string[],
  punchlines: { id: string; text: string }[],
  bookmarks: Bookmark[],
  /** 原文で読んでいるときの「読みやすく」の本文（章ごと）。一文を原文に当てるのに使う */
  alignTexts?: (string | undefined)[],
): { marks: LineMarks[]; punchlineSection: Map<string, number> } {
  const needles = punchlines
    .map((p) => ({ id: p.id, needle: normalize(p.text, true) }))
    .filter((p) => p.needle.length >= 4);
  const found = new Set<string>();
  const punchlineSection = new Map<string, number>();

  const marks = texts.map((text, si) => {
    const lineMarks: LineMarks = new Map();
    const lines = text.split("\n");
    const sectionBookmarks = bookmarks.filter((b) => b.sectionIndex === si);

    lines.forEach((line, li) => {
      if (!line) return;
      if (needles.length > found.size) {
        const loose = normalizeWithMap(line, true);
        for (const p of needles) {
          if (found.has(p.id)) continue;
          const r = locate(line, loose, p.needle, true);
          if (r) {
            found.add(p.id);
            punchlineSection.set(p.id, si);
            pushMark(lineMarks, li, { ...r, kind: "pl", id: p.id });
          }
        }
      }
      if (sectionBookmarks.length > 0) {
        const strict = normalizeWithMap(line, false);
        for (const b of sectionBookmarks) {
          const r = locate(line, strict, normalize(b.excerpt, false), false);
          if (r) pushMark(lineMarks, li, { ...r, kind: "bm", id: b.id });
        }
      }
    });
    return lineMarks;
  });

  // 1 行では見つからない一文（詩・歌・会話など、行をまたぐもの）: 章の行をつないで探す
  if (found.size < needles.length) {
    texts.forEach((text, si) => {
      if (found.size >= needles.length) return;
      const lines = text.split("\n");
      const joined = joinLines(lines);
      for (const p of needles) {
        if (found.has(p.id)) continue;
        const idx = joined.text.indexOf(p.needle);
        if (idx < 0) continue;
        if (joined.lineOf[idx + p.needle.length - 1] - joined.lineOf[idx] >= MAX_SPAN_LINES) continue;
        found.add(p.id);
        punchlineSection.set(p.id, si);
        markAcrossLines(marks[si], lines, joined, idx, p.needle.length, p.id);
      }
    });
  }

  // 原文でそのままは見つからない一文: 「読みやすく」の同じ行 → 原文の行の似ている部分
  if (alignTexts && found.size < needles.length) {
    const readableLines = alignTexts.map((t) => (t ? t.split("\n").map((l) => normalize(l, true)) : null));
    for (const p of needles) {
      if (found.has(p.id)) continue;
      let best: (ClauseRange & { si: number; li: number }) | null = null;
      for (let si = 0; si < readableLines.length; si++) {
        const rLines = readableLines[si];
        if (!rLines) continue;
        const li = rLines.findIndex((l) => l.includes(p.needle));
        if (li < 0) continue;
        const oLines = texts[si].split("\n");
        // 行の数が同じなら同じ行。違うときは前後 2 行と、行の位置の比率から見当をつけた行の前後も見る
        const candidates = new Map<number, number>();
        if (rLines.length === oLines.length) {
          candidates.set(li, ALIGN_MIN);
        } else {
          const center = Math.round((li * (oLines.length - 1)) / Math.max(1, rLines.length - 1));
          const reach = Math.max(2, Math.ceil(oLines.length * ALIGN_REACH));
          for (let oi = center - reach; oi <= center + reach; oi++) candidates.set(oi, ALIGN_MIN_FAR);
          for (let oi = li - 2; oi <= li + 2; oi++) candidates.set(oi, ALIGN_MIN);
        }
        for (const [oi, min] of candidates) {
          if (oi < 0 || oi >= oLines.length || !oLines[oi]) continue;
          const r = bestClauseRange(oLines[oi], p.needle);
          if (r && r.score >= min && (!best || r.score > best.score)) best = { ...r, si, li: oi };
        }
      }
      if (best) {
        found.add(p.id);
        punchlineSection.set(p.id, best.si);
        pushMark(marks[best.si], best.li, { start: best.start, end: best.end, kind: "pl", id: p.id });
      }
    }
  }

  return { marks, punchlineSection };
}

/** 2 組の印を章・行ごとに重ねる */
export function mergeMarks(a: LineMarks[], b: LineMarks[]): LineMarks[] {
  return a.map((lineMarks, si) => {
    const other = b[si];
    if (!other || other.size === 0) return lineMarks;
    if (lineMarks.size === 0) return other;
    const merged: LineMarks = new Map(lineMarks);
    for (const [li, ranges] of other) merged.set(li, [...(merged.get(li) ?? []), ...ranges]);
    return merged;
  });
}

/** 行を印つきで描く（付箋は下地をつけ、一文は飛ぶ先の目印だけを置く） */
export function renderMarkedLine(line: string, ranges: MarkRange[] | undefined): React.ReactNode[] {
  if (!ranges || ranges.length === 0) return renderWithRuby(line);

  const cuts = new Set<number>([0, line.length]);
  for (const r of ranges) {
    cuts.add(r.start);
    cuts.add(r.end);
  }
  const points = Array.from(cuts).sort((a, b) => a - b);
  const seenBookmarks = new Set<string>();
  const seenPunchlines = new Set<string>();
  const out: React.ReactNode[] = [];

  for (let k = 0; k < points.length - 1; k++) {
    const a = points[k];
    const b = points[k + 1];
    if (a >= b) continue;
    const seg = line.slice(a, b);
    const covering = ranges.filter((r) => r.start <= a && r.end >= b);
    if (covering.length === 0) {
      out.push(<Fragment key={`t${a}`}>{renderWithRuby(seg)}</Fragment>);
      continue;
    }
    const pl = covering.find((r) => r.kind === "pl");
    const bm = covering.find((r) => r.kind === "bm");
    // 付箋・一文へ飛ぶときの目印は、その印の最初の部分に
    const bmId = bm && !seenBookmarks.has(bm.id) ? `bookmark-${bm.id}` : undefined;
    if (bm) seenBookmarks.add(bm.id);
    const plFirst = pl && !seenPunchlines.has(pl.id) ? pl.id : undefined;
    if (pl) seenPunchlines.add(pl.id);
    // 一文には線を引かない（読者が引いた線ではないので）。一覧から飛ぶときの行き先の目印だけ持つ
    out.push(
      <span key={`m${a}`} id={bmId} data-pl={plFirst} className={bm ? "bm-highlight" : undefined}>
        {renderWithRuby(seg)}
      </span>,
    );
  }
  return out;
}
