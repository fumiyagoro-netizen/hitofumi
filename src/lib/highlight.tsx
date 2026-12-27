import React, { Fragment } from "react";
import type { Bookmark } from "@/lib/storage";
import type { ReadableSplit } from "@/types/content";
import { afterSplit, lineBeforeSplit } from "@/lib/line-split";
import { findPassage, type Passage } from "@/lib/passage";
import { dropRubyMarks, renderWithRuby, rubyGroups, stripRuby, unmarkedIndex, visibleIndices } from "@/lib/ruby";

/**
 * 本文の印: 読者が貼った付箋（黄色い下地）と、作品の一文の位置。
 * 付箋は貼った位置（行と行の中の位置）を持っているので、そこに置く。位置のない古い付箋や、
 * 貼ったときと違う本文（読みやすく／原文）で読んでいるときは、付箋の文を本文から探して最初の1か所に置く。
 * 本文の言い回しを直して同じ文がなくなった付箋は、いちばん似ている文に置く。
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
  /** 行をまたぐ印の 2 行目から（飛ぶ先の目印はつけない） */
  cont?: boolean;
}

/** 行ごとの印（行の番号 → 印） */
export type LineMarks = Map<number, MarkRange[]>;

/** 半角の (かな) は、本文のルビを全角にそろえる前（2026-12）に貼った付箋の文に残っている */
const RUBY = /（[ぁ-んァ-ヺー、・ゝゞヽヾ]+）|\([ぁ-んァ-ヺー、・ゝゞヽヾ]+\)/y;
/** ルビの親字を決める｜（後ろに親字と読みが続くもの。ruby.tsx の「｜親字（よみ）」と同じ） */
const RUBY_MARK = /｜[^｜（）\n]{1,20}（[ぁ-んァ-ヺー、・ゝゞヽヾ]+）/y;

/** line の i 文字目が、ルビの親字を決める｜か */
function isRubyMark(line: string, i: number): boolean {
  if (line[i] !== "｜") return false;
  RUBY_MARK.lastIndex = i;
  return RUBY_MARK.test(line);
}
/** 一文を探すときに無視する字（空白・かぎかっこ・句読点など） */
const LOOSE_SKIP = /[\s　「」『』（）()、。，．,.！？!?…―ー—─・＝=]/;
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
    if (isRubyMark(line, i)) continue;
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

/** 見つかった範囲を広げる: 直後のルビと、親字の前の｜は一緒に。loose なら句読点・閉じかっこまで、開きかっこから */
function widen(line: string, start: number, end: number, loose: boolean): { start: number; end: number } {
  RUBY.lastIndex = end;
  const ruby = RUBY.exec(line);
  if (ruby) end += ruby[0].length;
  if (start > 0 && isRubyMark(line, start - 1)) start--;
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

/** 行をまたいで見つかった一文・付箋に、行ごとの印をつける */
function markAcrossLines(
  marks: LineMarks,
  lines: string[],
  joined: JoinedText,
  idx: number,
  length: number,
  id: string,
  kind: MarkKind = "pl",
) {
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
    pushMark(marks, li, { ...widen(line, start, end, true), kind, id, cont: li !== first || undefined });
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
/** 章が短いときも、見当をつけた所の前後これだけの字は見る */
const ALIGN_REACH_CHARS = 400;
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
  for (const m of line.matchAll(/（[ぁ-んァ-ヺー、・ゝゞヽヾ]+）/g)) {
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

/** かっこの中（読みと、「読みやすく」に足した短い説明）を除いた字。原文での位置の見当に使う */
function withoutNotes(text: string): string {
  return normalize(text.replace(/（[^（）]*）/g, ""), true);
}

/** 行ごとの、章の頭からの字数（その行の終わりまで） */
function lineEnds(lines: string[]): number[] {
  let n = 0;
  return lines.map((l) => (n += l.length));
}

function pushMark(marks: LineMarks, li: number, mark: MarkRange) {
  const list = marks.get(li);
  if (list) list.push(mark);
  else marks.set(li, [mark]);
}

/**
 * 作品の全部の章について、一文の位置を探す。
 * 一文は作品の中で最初に見つかった1か所だけ（章の割り当ては当てにならないので全章を探す）。
 */
export function computeWorkMarks(
  texts: string[],
  punchlines: { id: string; text: string }[],
  /** 原文で読んでいるときの「読みやすく」の本文（章ごと）。一文を原文に当てるのに使う */
  alignTexts?: (string | undefined)[],
  /** 「読みやすく」の長い段落を分けた記録（章ごと） */
  splits?: (ReadableSplit | undefined)[],
): { marks: LineMarks[]; punchlineSection: Map<string, number> } {
  const needles = punchlines
    .map((p) => ({ id: p.id, needle: normalize(p.text, true) }))
    .filter((p) => p.needle.length >= 4);
  const found = new Set<string>();
  const punchlineSection = new Map<string, number>();

  const marks = texts.map((text, si) => {
    const lineMarks: LineMarks = new Map();
    const lines = text.split("\n");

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
        // 行の数が同じなら同じ行（段落を分けた章は、分ける前の行で比べる）。違うときは、章の頭からの字の割合で見当をつけた所の前後を見る
        const candidates = new Map<number, number>();
        const split = splits?.[si];
        if (rLines.length - (split?.lines.length ?? 0) === oLines.length) {
          candidates.set(split ? lineBeforeSplit(split, li) : li, ALIGN_MIN);
        } else {
          // 足した説明の字は数えない（説明が多い作品で、見当が後ろへずれるため）
          const rPlain = alignTexts[si]!.split("\n").map(withoutNotes);
          const rEnds = lineEnds(rPlain);
          const oEnds = lineEnds(oLines.map(withoutNotes));
          const total = oEnds[oEnds.length - 1];
          const at = ((rEnds[li] - rPlain[li].length + Math.max(0, rPlain[li].indexOf(p.needle))) / Math.max(1, rEnds[rEnds.length - 1])) * total;
          const reach = Math.max(ALIGN_REACH_CHARS, total * ALIGN_REACH);
          oEnds.forEach((end, oi) => {
            const start = oi ? oEnds[oi - 1] : 0;
            if (end < at - reach || start > at + reach) return;
            candidates.set(oi, start <= at && at < end ? ALIGN_MIN : ALIGN_MIN_FAR);
          });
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

/** 本文のどちらを表示しているか */
export type TextKind = "readable" | "original";

/** 行をまたぐ付箋の 2 行目から: 行頭の字下げを飛ばした位置 */
function contStart(line: string): number {
  let i = 0;
  while (i < line.length && /[\s　]/.test(line[i])) i++;
  return i;
}

/** 付箋の範囲（行と、行の中の位置）が指す、画面に見えている字。行をまたぐときは「　」でつなぐ */
export function excerptOf(lines: string[], r: NonNullable<Bookmark["range"]>): string | null {
  if (r.startLine < 0 || r.endLine >= lines.length || r.startLine > r.endLine) return null;
  const parts: string[] = [];
  for (let li = r.startLine; li <= r.endLine; li++) {
    const line = lines[li];
    const a = li === r.startLine ? r.start : contStart(line);
    const b = li === r.endLine ? r.end : line.length;
    if (a < 0 || b > line.length || a > b) return null;
    const part = stripRuby(line.slice(a, b)).trimEnd();
    if (part) parts.push(part);
  }
  return parts.join("　");
}

/**
 * ｜（ルビの親字の印）を足す前の本文で貼った付箋の位置を、いまの本文の位置に直す。
 * 範囲の行から｜を外すと、貼ったときと同じ行になる。そこで抜き書きが合えば、位置を｜の分だけずらして返す。
 * 合わなければ null（｜のない行だけなら、ここでは何もしない）
 */
function rangeBeforeMarks(
  lines: string[],
  r: NonNullable<Bookmark["range"]>,
  excerpt: string,
): NonNullable<Bookmark["range"]> | null {
  if (r.startLine < 0 || r.endLine >= lines.length || r.startLine > r.endLine) return null;
  let plain: string[] | null = null;
  for (let li = r.startLine; li <= r.endLine; li++) {
    if (!lines[li].includes("｜")) continue;
    const p = dropRubyMarks(lines[li]);
    if (p === lines[li]) continue;
    if (!plain) plain = lines.slice();
    plain[li] = p;
  }
  if (!plain || excerptOf(plain, r) !== excerpt) return null;
  const startMap = unmarkedIndex(lines[r.startLine]);
  const endMap = unmarkedIndex(lines[r.endLine]);
  const start = startMap[r.start];
  const end = r.end > 0 ? endMap[r.end - 1] + 1 : 0;
  if (start == null || end == null || Number.isNaN(end)) return null;
  return { ...r, start, end };
}

/** 範囲の頭か終わりが、ルビの読み（かっこの中）にある。貼るときはルビの組ごとにそろえるので、ふつうは起きない */
function cutsReading(lines: string[], r: NonNullable<Bookmark["range"]>): boolean {
  const startLine = lines[r.startLine];
  const endLine = lines[r.endLine];
  if (startLine == null || endLine == null) return false;
  if (rubyGroups(startLine).some((g) => r.start >= g.baseEnd && r.start < g.end)) return true;
  return rubyGroups(endLine).some((g) => r.end > g.baseEnd && r.end < g.end);
}

/** くり返しの記号（そろ／＼、くれ／″＼）を開く前の本文で貼った付箋の文を、開いたあとの本文（そろそろ、くれぐれ）に合わせる */
function openRepeatMarks(excerpt: string): string {
  return excerpt.replace(/(.)(.)／(″?)＼/g, (_, a: string, b: string, voiced: string) => a + b + (voiced ? (a + "\u3099").normalize("NFC") : a) + b);
}

/** 半角の (かな) が見えていたころは、かっこの途中で切って貼れた。端に残った読みの切れ端を除く */
function dropCutReading(excerpt: string): string {
  return excerpt.replace(/^[ぁ-んァ-ヺー、・ゝゞヽヾ]*\)/, "").replace(/\([ぁ-んァ-ヺー、・ゝゞヽヾ]*$/, "");
}

/** いまの本文で置くところを決めた付箋 */
export type PlacedBookmark = Bookmark & {
  /** 同じ文がなくなったので、いちばん似ている文に置く（range がその位置） */
  similar?: true;
};

/** 本文ごとに一度だけ用意するもの（付箋を貼る・はがすたびに、全部の付箋を探し直さないように） */
interface Prepared {
  joined: Map<number, string>;
  lines: string[][] | null;
  /** 似ている文を探した結果（なかったものは null） */
  found: Map<string, Passage | null>;
}
const preparedTexts = new WeakMap<string[], Prepared>();

/**
 * いま表示している本文に合わせて、付箋の置き場所を直して返す（保存しているものは書き換えない）。
 * - 章を組み直した作品で、付箋の文が覚えた番号の章になければ、いまその文がある章に
 * - 言い回しを直して同じ文がどこにもなければ、いちばん似ている文に
 * どちらもなければそのまま返す。
 */
export function rehomeBookmarks(
  bookmarks: Bookmark[],
  texts: string[],
  kinds: TextKind[],
  /** 「読みやすく」の長い段落を分けた記録（章ごと） */
  splits?: (ReadableSplit | undefined)[],
): PlacedBookmark[] {
  if (bookmarks.length === 0) return bookmarks;
  const prepared: Prepared = preparedTexts.get(texts) ?? { joined: new Map(), lines: null, found: new Map() };
  preparedTexts.set(texts, prepared);
  const textOf = (si: number) => {
    let t = prepared.joined.get(si);
    if (t == null) {
      t = joinLines(texts[si].split("\n")).text;
      prepared.joined.set(si, t);
    }
    return t;
  };
  return bookmarks.map((saved) => {
    // 段落を分ける前に貼った付箋は、行の番号をいまの本文のものに読み替えてから探す
    const r = saved.range;
    const split = r?.text === "readable" && kinds[saved.sectionIndex] === "readable" ? splits?.[saved.sectionIndex] : undefined;
    let b = saved;
    let last: number | undefined;
    if (r && split && saved.createdAt < split.at) {
      const lines = (prepared.lines ??= texts.map((t) => t.split("\n")))[saved.sectionIndex];
      const from = afterSplit(split, lines, r.startLine, r.start);
      const to = afterSplit(split, lines, r.endLine, r.end, true);
      b = { ...saved, range: { ...r, startLine: from.li, start: from.offset, endLine: to.li, end: to.offset } };
      last = to.last;
    }
    const excerpt = openRepeatMarks(dropCutReading(b.excerpt));
    const needle = normalize(excerpt, true);
    if (needle.length < 4 && !b.context) return b;
    const has = (si: number) => textOf(si).includes(needle);
    if (b.sectionIndex >= 0 && b.sectionIndex < texts.length && has(b.sectionIndex)) return b;
    const similar = (): PlacedBookmark | null => {
      const key = JSON.stringify([b.excerpt, b.sectionIndex, b.range, b.context]);
      let p = prepared.found.get(key);
      if (p === undefined) {
        prepared.lines ??= texts.map((t) => t.split("\n"));
        p = findPassage(excerpt, prepared.lines, { si: b.sectionIndex, li: b.range?.startLine, offset: b.range?.start, last }, b.context);
        prepared.found.set(key, p);
      }
      if (!p) return null;
      const range = { text: kinds[p.si], startLine: p.startLine, start: p.start, endLine: p.endLine, end: p.end };
      return { ...b, sectionIndex: p.si, range, similar: true };
    };
    // 短い文はよそにも同じ字があるので、前後の字を覚えていれば先に合わせてみる
    if (b.context && needle.length < 12) {
      const p = similar();
      if (p) return p;
    }
    let best = -1;
    for (let si = 0; si < texts.length; si++) {
      if (si === b.sectionIndex || !has(si)) continue;
      if (best < 0 || Math.abs(si - b.sectionIndex) < Math.abs(best - b.sectionIndex)) best = si;
    }
    // 行の番号は前の章の中のものなので、位置は捨てて文で探す
    if (best >= 0) return { ...b, sectionIndex: best, range: undefined };
    return similar() ?? b;
  });
}

/**
 * 付箋の印。貼った位置があって、いまの本文でもそこに同じ文があれば、その位置に置く。
 * そうでなければ、付箋の文を章の中から探して最初の 1 か所に置く。
 * 似ている文に置くと決めた付箋（similar）は、決めた位置に置く。
 */
export function computeBookmarkMarks(texts: string[], kinds: TextKind[], bookmarks: PlacedBookmark[]): LineMarks[] {
  const marks: LineMarks[] = texts.map(() => new Map());
  const linesOf = new Map<number, string[]>();
  const getLines = (si: number) => {
    let l = linesOf.get(si);
    if (!l) {
      l = (texts[si] ?? "").split("\n");
      linesOf.set(si, l);
    }
    return l;
  };

  for (const b of bookmarks) {
    const si = b.sectionIndex;
    if (si < 0 || si >= texts.length) continue;
    const lines = getLines(si);
    const r = b.range;
    // 貼った位置にそのまま。ルビの｜を足す前に貼った付箋なら、｜を外した行で位置を合わせ、｜を足した行の位置に直す
    // （｜の分ずれた位置が、たまたまルビの読みの中の同じ字に当たることがあるので、読みの中で始まる・終わる範囲は
    // ｜を外した行でも合わせてみて、合えばそちらを使う）
    let at: typeof r | null = null;
    if (r && r.text === kinds[si]) {
      if (b.similar) at = { ...r, ...snapAcross(lines, r) };
      else if (excerptOf(lines, r) === b.excerpt) at = cutsReading(lines, r) ? (rangeBeforeMarks(lines, r, b.excerpt) ?? r) : r;
      else at = rangeBeforeMarks(lines, r, b.excerpt);
    }
    if (at) {
      for (let li = at.startLine; li <= at.endLine; li++) {
        const start = li === at.startLine ? at.start : contStart(lines[li]);
        const end = li === at.endLine ? at.end : lines[li].length;
        if (start < end) pushMark(marks[si], li, { start, end, kind: "bm", id: b.id, cont: li !== at.startLine || undefined });
      }
      continue;
    }
    // 位置で置けないときは探す: まず 1 行の中、なければ行をつないで。
    // 同じ本文で貼った位置があれば（本文が少し変わって位置がずれたときなど）そこにいちばん近いところ、
    // なければ章の中で最初のところ
    const near = r && r.text === kinds[si] ? r : null;
    const distance = (li: number, start: number) =>
      near ? Math.abs(li - near.startLine) * 1e6 + Math.abs(start - near.start) : li * 1e6 + start;
    const excerpt = openRepeatMarks(dropCutReading(b.excerpt));
    const needle = normalize(excerpt, false);
    let best: { li: number; start: number; end: number; d: number } | null = null;
    if (needle.length >= 2) {
      for (let li = 0; li < lines.length; li++) {
        if (!lines[li]) continue;
        const norm = normalizeWithMap(lines[li], false);
        for (let idx = norm.text.indexOf(needle); idx >= 0; idx = norm.text.indexOf(needle, idx + 1)) {
          const hit = widen(lines[li], norm.map[idx], norm.map[idx + needle.length - 1] + 1, false);
          const d = distance(li, hit.start);
          if (!best || d < best.d) best = { li, ...hit, d };
        }
        if (best && !near) break;
      }
    }
    if (best) {
      pushMark(marks[si], best.li, { start: best.start, end: best.end, kind: "bm", id: b.id });
      continue;
    }
    const loose = normalize(excerpt, true);
    if (loose.length < 2) continue;
    const joined = joinLines(lines);
    let bestIdx = -1;
    let bestD = Infinity;
    for (let idx = joined.text.indexOf(loose); idx >= 0; idx = joined.text.indexOf(loose, idx + 1)) {
      if (joined.lineOf[idx + loose.length - 1] - joined.lineOf[idx] >= MAX_SPAN_LINES) {
        if (!near) break;
        continue;
      }
      const d = distance(joined.lineOf[idx], joined.posOf[idx]);
      if (d < bestD) {
        bestD = d;
        bestIdx = idx;
      }
      if (!near) break;
    }
    if (bestIdx >= 0) markAcrossLines(marks[si], lines, joined, bestIdx, loose.length, b.id, "bm");
  }
  return marks;
}

/**
 * 印の端が「｜親字（よみ）」の組の途中にあれば、組の外まで広げる。組の途中で切ると、｜が字として出たり、
 * 読みが前の漢字にかかったりするので。｜のない組は前と同じ（途中で切ってもそれぞれにルビがかかる）。
 * renderMarkedLine と visibleMap で同じものを使う
 */
function fitRanges(line: string, ranges: MarkRange[]): MarkRange[] {
  if (!line.includes("｜")) return ranges;
  const marked = rubyGroups(line).filter((g) => g.start < g.baseStart);
  if (marked.length === 0) return ranges;
  return ranges.map((r) => {
    let { start, end } = r;
    for (const g of marked) {
      if (start > g.start && start < g.end) start = g.start;
      if (end > g.start && end < g.end) end = g.end;
    }
    return start === r.start && end === r.end ? r : { ...r, start, end };
  });
}

/** 行を描くときの区切り（印の端）。renderMarkedLine と visibleMap で同じものを使う */
function segmentCuts(line: string, ranges: MarkRange[]): number[] {
  const cuts = new Set<number>([0, line.length]);
  for (const r of ranges) {
    cuts.add(r.start);
    cuts.add(r.end);
  }
  return Array.from(cuts).sort((a, b) => a - b);
}

/**
 * 描いた行の、画面に見えている字（ルビの読みを除く）が元の行のどこにあるか。
 * renderMarkedLine は印の端で行を区切ってからルビを付けるので、同じ区切り方で数える。
 */
export function visibleMap(line: string, ranges: MarkRange[] | undefined): number[] {
  if (!ranges || ranges.length === 0) return visibleIndices(line);
  const points = segmentCuts(line, fitRanges(line, ranges));
  const out: number[] = [];
  for (let k = 0; k < points.length - 1; k++) {
    const a = points[k];
    const b = points[k + 1];
    if (a >= b) continue;
    out.push(...visibleIndices(line.slice(a, b), a));
  }
  return out;
}

/** 範囲の端がルビの組の途中にあれば、組の外まで広げる（漢字と読みを離さない） */
export function snapToRuby(line: string, start: number, end: number): { start: number; end: number } {
  for (const g of rubyGroups(line)) {
    if (start > g.start && start < g.end) start = g.start;
    if (end > g.start && end < g.end) end = g.end;
  }
  return { start, end };
}

/** 行をまたぐかもしれない範囲の端を、ルビの組の外へ広げる */
function snapAcross(lines: string[], r: NonNullable<Bookmark["range"]>): { start: number; end: number } {
  if (r.startLine === r.endLine) return snapToRuby(lines[r.startLine], r.start, r.end);
  const start = snapToRuby(lines[r.startLine], r.start, lines[r.startLine].length).start;
  return { start, end: snapToRuby(lines[r.endLine], 0, r.end).end };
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
export function renderMarkedLine(line: string, marks: MarkRange[] | undefined): React.ReactNode[] {
  if (!marks || marks.length === 0) return renderWithRuby(line);
  const ranges = fitRanges(line, marks);

  const points = segmentCuts(line, ranges);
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
    const bmId = bm && !bm.cont && !seenBookmarks.has(bm.id) ? `bookmark-${bm.id}` : undefined;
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
