/**
 * 栞: 読みかけの場所を「何章の何行目の何字目」で覚え、次に開いたときにそこを開く。
 *
 * - 読む画面を離れたときに、そのとき画面のいちばん上にあった行（縦読みならページの最初の列）に挟まる
 * - 一覧やバーで飛んで、そこで読み進めずに離れたときは動かさない
 * - 前に戻って読み返していたときも動かさない（栞は先へだけ進む）
 * - 読み終えたら外す
 *
 * 位置は元の文字列（ルビの読みも数える）で持つ。本文が変わったときや、読みやすく版と原文を
 * 入れ替えたときは、そこから先の字（excerpt）で探し直す。章を組み直したときは、ほかの章も探す。
 * 言い回しを直して同じ字がなくなったときは、いちばん似ている文のところにする。
 */
import { dropRubyMarks, rubyGroups, stripRuby, unmarkedIndex, visibleIndices } from "@/lib/ruby";
import { visibleMap, type MarkRange, type TextKind } from "@/lib/highlight";
import { afterSplit } from "@/lib/line-split";
import { findPassage, foldText } from "@/lib/passage";
import { charRectAt, pointAt, type PickPoint } from "@/lib/text-pick";
import type { Shiori } from "@/lib/storage";
import type { ReadableSplit } from "@/types/content";

export interface ShioriPos {
  si: number;
  li: number;
  offset: number;
}

/** 長い線は字が何種類かある。本文でそろえた（2026-12）あとも、前の字で覚えた栞が戻るように、同じ字とみなす */
const sameDash = (text: string) => text.replace(/[—─]/g, "―");

/** 探し直しに使う字の数 */
const MATCH_CHARS = 12;

/** その位置から先の見えている字 */
export function excerptAt(line: string, offset: number, n = 30): string {
  return stripRuby(line.slice(offset)).trim().slice(0, n);
}

const END = /[。！？!?][」』）)]*/g;

/**
 * 作品ページに出す、栞のところの書き出し。栞の行は文の途中から始まることが多いので、
 * 前の文の終わり（「ある。」など）から始まるなら次の文から、文の頭が近ければ文の頭から、
 * どちらでもなければ「…」をつけて見せる。
 */
export function leadAt(line: string, offset: number, n = 30): string {
  const vis = stripRuby(line);
  const idx = visibleIndices(line);
  let v = idx.findIndex((i) => i >= offset);
  if (v < 0) v = vis.length;
  const tail = vis.slice(v);
  // 前の文の終わりが栞のすぐ後ろにある: 次の文から
  const firstEnd = [...tail.slice(0, 12).matchAll(END)][0];
  if (firstEnd && firstEnd.index != null) {
    const next = tail.slice(firstEnd.index + firstEnd[0].length).trim();
    if (next.length >= 6) return next.slice(0, n);
  }
  // 文の頭が近い: 文の頭から
  const head = vis.slice(0, v);
  const ends = [...head.matchAll(END)];
  const last = ends[ends.length - 1];
  const s = last && last.index != null ? last.index + last[0].length : 0;
  const start = vis.slice(s, v).search(/[^\s　]/);
  if (start < 0 || v - (s + start) <= 24) return vis.slice(start < 0 ? v : s + start).trim().slice(0, n);
  return "…" + tail.trim().slice(0, n);
}

/** 本文の中の前後を比べる数（章の番号 + 章の中の割合）。読みやすく版と原文のあいだでもおおよそ比べられる */
export function orderOf(p: ShioriPos, sectionLines: string[][]): number {
  const lines = sectionLines[p.si] ?? [];
  let before = 0;
  let total = 0;
  lines.forEach((line, i) => {
    if (i < p.li) before += line.length + 1;
    total += line.length + 1;
  });
  const within = total > 0 ? Math.min(0.999999, (before + p.offset) / total) : 0;
  return p.si + within;
}

/** 章をまたいで探すときに、覚えた字が最低これだけ要る（短いと、たまたま同じ字に当たる） */
const MIN_FAR_CHARS = 8;
/** 覚えた字がそれより短くても、読んだところからこれより近ければ同じ場所とみなす（作品全体に対する割合） */
const NEAR = 0.01;
/** 覚えた章と行がいまの本文で指す場所が、読んだところとこれより離れていたら、章を組み直したものとみなす */
const MOVED = 0.05;

/**
 * 栞の位置を、いま読んでいる本文の中で見つける（見つからなければ null）。
 * 章を組み直した作品では、覚えた章の番号も行の番号も当てにならないので、作品全体から
 * 「読んだところ」（ratio）にいちばん近い、同じ字のところを探す
 */
export function locateShiori(
  saved: Shiori,
  kinds: TextKind[],
  sectionLines: string[][],
  /** 「読みやすく」の長い段落を分けた記録（章ごと） */
  splits?: (ReadableSplit | undefined)[],
): ShioriPos | null {
  const pos = locateLine(saved, kinds, sectionLines, splits);
  return pos && belowHeading(pos, sectionLines[pos.si]);
}

/** 小見出しの行には栞を挟めない（画面の字に場所の印がない）ので、すぐ下の本文の頭にする */
function belowHeading(pos: ShioriPos, lines: string[]): ShioriPos {
  if (!lines[pos.li]?.startsWith("## ")) return pos;
  const li = lines.findIndex((line, i) => i > pos.li && line.trim() !== "" && line.trim() !== "---" && !line.startsWith("## "));
  return li < 0 ? pos : { si: pos.si, li, offset: 0 };
}

function locateLine(
  saved: Shiori,
  kinds: TextKind[],
  sectionLines: string[][],
  splits?: (ReadableSplit | undefined)[],
): ShioriPos | null {
  // 段落を分ける前に挟んだ栞は、行の番号をいまの本文のものに読み替えてから探す
  const split = saved.text === "readable" && kinds[saved.sectionIndex] === "readable" ? splits?.[saved.sectionIndex] : undefined;
  const at = split && saved.updatedAt < split.at ? afterSplit(split, sectionLines[saved.sectionIndex], saved.line, saved.offset) : null;
  const s = at ? { ...saved, line: at.li, offset: at.offset } : saved;
  const same = locateSame(s, kinds, sectionLines);
  // 覚えた字が短い（段落の終わりの「った。」など）と、よそにも同じ字がある: 覚えた位置そのままのとき以外は、前後の字も合わせて探す
  const short = foldText(s.excerpt).length < MIN_FAR_CHARS;
  const gap = same != null && s.ratio != null ? Math.abs(placeRatio(same, sectionLines) - s.ratio) : 0;
  const still = same != null && same.si === s.sectionIndex && same.li === s.line && same.offset === s.offset && kinds[same.si] === s.text;
  // 頭の字は同じでも続きが違う（「るのである。というのは、」など、どこにでもある言い方）ときも、似た文を探す
  if (same && (still ? !short || gap <= NEAR * 5 : !short && restAgrees(s, same, sectionLines))) return same;

  const hint = { si: s.sectionIndex, li: s.line, offset: s.offset, last: at?.last, ratio: s.ratio };
  const p = s.context?.after
    ? findPassage(s.context.after, sectionLines, hint, { before: s.context.before, after: "" }, true)
    : findPassage(s.excerpt, sectionLines, hint, contextInLead(s), true);
  if (p) return { si: p.si, li: p.startLine, offset: p.start };
  const tail = short ? locateTail(s, kinds, sectionLines) : null;
  if (tail) return tail;
  // 短い字だけが、読んだところから離れて見つかった: 違う場所なので使わない
  return same && gap <= NEAR * 2 ? same : keepLine(s, kinds, sectionLines);
}

/**
 * 覚えた字がどこにもない（短い歌の行を書き直したなど）: 行の数は変えずに直しているので、
 * 覚えた行が「読んだところ」と合っていれば、その行に戻す。合わなければ null（％で開く）
 */
function keepLine(s: Shiori, kinds: TextKind[], sectionLines: string[][]): ShioriPos | null {
  const line = sectionLines[s.sectionIndex]?.[s.line];
  if (s.ratio == null || kinds[s.sectionIndex] !== s.text || !line?.trim() || line.trim() === "---") return null;
  const offset = visibleIndices(line).filter((i) => i <= s.offset).pop() ?? 0;
  const pos = { si: s.sectionIndex, li: s.line, offset };
  return Math.abs(placeRatio(pos, sectionLines) - s.ratio) <= NEAR ? pos : null;
}

/**
 * 覚えた字が短い（段落の終わりに挟んだ）栞を、同じ字で終わる段落の中から探す。
 * 長い段落を分けると行の番号がずれるので、読んだところ（ratio）に近いもののうち、
 * 行の中の位置まで同じ段落、行の番号が同じで位置も近い段落（言い回しだけ直した）、いちばん近い段落の順に選ぶ
 */
function locateTail(s: Shiori, kinds: TextKind[], sectionLines: string[][]): ShioriPos | null {
  const want = sameDash(s.excerpt).trim();
  if (s.ratio == null || !want) return null;
  let best: ShioriPos | null = null;
  let bestD = Infinity;
  const total = Math.max(1, sectionLines.reduce((n, lines) => lines.reduce((m, line) => m + line.length + 1, n), 0));
  let at = 0;
  for (let si = 0; si < sectionLines.length; si++) {
    for (let li = 0; li < sectionLines[si].length; li++) {
      const line = sectionLines[si][li];
      const from = at;
      at += line.length + 1;
      if (kinds[si] !== s.text || Math.abs(at / total - s.ratio) > NEAR * 3) continue;
      const vis = sameDash(stripRuby(line)).trimEnd();
      if (!vis.endsWith(want)) continue;
      const offset = visibleIndices(line)[vis.length - want.length] ?? 0;
      const gap = Math.abs((from + offset) / total - s.ratio);
      if (gap > NEAR * 2) continue;
      const sameLine = si === s.sectionIndex && li === s.line && Math.abs(offset - s.offset) <= Math.max(20, s.offset * 0.15);
      const d = gap + (offset === s.offset ? 0 : sameLine ? NEAR / 2 : NEAR * 2);
      if (d < bestD) {
        bestD = d;
        best = { si, li, offset };
      }
    }
  }
  return best;
}

/** 頭の MATCH_CHARS 字で見つけたところの、その続きも、覚えた字とだいたい同じか */
function restAgrees(s: Shiori, p: ShioriPos, sectionLines: string[][]): boolean {
  const want = foldText(s.excerpt.slice(MATCH_CHARS));
  if (want.length < 6) return true;
  const have = foldText(excerptAt(sectionLines[p.si][p.li], p.offset, s.excerpt.length + 8).slice(MATCH_CHARS));
  let hit = 0;
  for (let i = 0; i + 2 <= want.length; i++) if (have.includes(want.slice(i, i + 2))) hit++;
  return hit >= (want.length - 1) * 0.3;
}

/** 前後の字を覚えていない栞: 書き出し（lead）が文の頭から始まっていれば、栞までの字を前の字として使う */
function contextInLead(s: Shiori): { before: string; after: string } | undefined {
  const at = s.lead && !s.lead.startsWith("…") && s.excerpt ? s.lead.lastIndexOf(s.excerpt) : -1;
  return at > 0 ? { before: s.lead!.slice(0, at), after: "" } : undefined;
}

/** 作品全体の中での割合（0〜1） */
function placeRatio(p: ShioriPos, sectionLines: string[][]): number {
  let at = p.offset;
  let total = 0;
  sectionLines.forEach((lines, si) =>
    lines.forEach((line, li) => {
      if (si < p.si || (si === p.si && li < p.li)) at += line.length + 1;
      total += line.length + 1;
    }),
  );
  return at / Math.max(1, total);
}

/** 覚えた字と同じ字のあるところ */
function locateSame(s: Shiori, kinds: TextKind[], sectionLines: string[][]): ShioriPos | null {
  const sizes = sectionLines.map((lines) => lines.reduce((n, line) => n + line.length + 1, 0));
  const total = Math.max(1, sizes.reduce((x, y) => x + y, 0));
  const starts: number[] = [];
  sizes.reduce((x, size, i) => ((starts[i] = x), x + size), 0);
  /** 作品全体の中での割合（0〜1） */
  const ratioAt = (si: number, li: number, offset: number) => {
    let n = starts[si] + offset;
    for (let i = 0; i < li; i++) n += (sectionLines[si][i]?.length ?? 0) + 1;
    return n / total;
  };

  const known = sectionLines[s.sectionIndex];
  const inPlace = known != null && s.line < known.length;
  const moved = s.ratio != null && (!inPlace || Math.abs(ratioAt(s.sectionIndex, s.line, s.offset) - s.ratio) > MOVED);
  const here = locateInSection(s, kinds, sectionLines, s.sectionIndex);
  // 横書きの「読んだところ」はスクロールの割合なので、短い作品では字の割合とずれる。
  // 覚えた行に同じ字があるなら、章は変わっていない
  if (here && (!moved || here.li === s.line)) return here;

  const long = s.excerpt.slice(0, MATCH_CHARS).trim().length >= MIN_FAR_CHARS;
  const ratio = s.ratio;
  if (ratio == null) {
    // 「読んだところ」のない古い栞: 覚えた番号に近い章から
    if (!long) return null;
    const near = sizes.map((_, si) => si).sort((x, y) => Math.abs(x - s.sectionIndex) - Math.abs(y - s.sectionIndex));
    for (const si of near) {
      const found = locateInSection(s, kinds, sectionLines, si);
      if (found) return found;
    }
    return null;
  }
  const far = sizes
    .map((size, si) => {
      const from = starts[si] / total;
      const to = (starts[si] + size) / total;
      return { si, d: ratio < from ? from - ratio : Math.max(0, ratio - to), aim: (ratio * total - starts[si]) / Math.max(1, size) };
    })
    .sort((x, y) => x.d - y.d);
  let best: ShioriPos | null = null;
  let bestD = long ? Infinity : NEAR;
  for (const { si, d, aim } of far) {
    if (d >= bestD) break;
    const found = locateInSection(s, kinds, sectionLines, si, Math.min(1, Math.max(0, aim)));
    if (!found) continue;
    const gap = Math.abs(ratioAt(found.si, found.li, found.offset) - ratio);
    if (gap < bestD) {
      best = found;
      bestD = gap;
    }
  }
  return best ?? here;
}

/**
 * 1 つの章の中で探す。aim（章の中の割合 0〜1）があれば、覚えた行の番号ではなく、そこに近いものを選ぶ
 */
function locateInSection(s: Shiori, kinds: TextKind[], sectionLines: string[][], si: number, aim?: number): ShioriPos | null {
  const lines = sectionLines[si];
  if (!lines) return null;
  const want = sameDash(s.excerpt.slice(0, MATCH_CHARS));

  // 同じ本文なら、覚えた位置にそのまま
  if (aim == null && kinds[si] === s.text) {
    const line = lines[s.line];
    if (line != null && s.offset <= line.length && (!want || sameDash(excerptAt(line, s.offset, want.length)) === want)) {
      return { si, li: s.line, offset: s.offset };
    }
    // ルビの｜を足す前に挟んだ栞: ｜を外した行で同じ位置に同じ字があれば、｜を足した行の位置に直す
    if (line != null && want && line.includes("｜")) {
      const plain = dropRubyMarks(line);
      if (plain !== line && s.offset <= plain.length && sameDash(excerptAt(plain, s.offset, want.length)) === want) {
        let offset = unmarkedIndex(line)[s.offset];
        // 「麗々（れいれい）」のかっこの中に挟んでいた: いまは読み（ルビ）なので、その親字の頭へ
        const g = rubyGroups(line).find((g) => offset >= g.baseEnd && offset < g.end);
        if (g) offset = g.baseStart;
        return { si, li: s.line, offset };
      }
    }
  }
  if (!want) return null;

  // 本文が違う・変わった: 同じ章の中で、その字があるところ（覚えた位置にいちばん近いもの。同じ行なら覚えた字の位置に近いもの）
  // 章を組み直したあとは、行の長さがまちまちなので、字の数で測る
  const ends: number[] = [];
  if (aim != null) lines.reduce((n, line, i) => (ends[i] = n + line.length + 1), 0);
  const size = Math.max(1, ends[ends.length - 1] ?? 1);
  const ratio = aim ?? s.line / Math.max(1, lines.length);
  // 頭の字は同じでも続きの違う行（唄のくり返しなど）は、続きまで同じ行がすぐ近くにあるなら選ばない
  const whole = sameDash(s.excerpt);
  const search = (needle: string, view: (line: string) => { vis: string; idx: number[] }): ShioriPos | null => {
    let best: ShioriPos | null = null;
    let bestD = Infinity;
    lines.forEach((line, li) => {
      const { vis, idx } = view(line);
      for (let v = vis.indexOf(needle); v >= 0; v = vis.indexOf(needle, v + 1)) {
        const offset = idx[v] ?? 0;
        const at = aim == null ? li / lines.length : ((ends[li - 1] ?? 0) + offset) / size;
        const d = Math.abs(at - ratio) + (aim == null ? Math.abs(offset - s.offset) * 1e-9 : 0) + (vis.startsWith(whole, v) ? 0 : 0.05);
        if (d < bestD) {
          bestD = d;
          best = { si, li, offset };
        }
      }
    });
    return best;
  };
  const found = search(want, (line) => ({ vis: sameDash(stripRuby(line)), idx: visibleIndices(line) }));
  if (found || !/[（）()]/.test(want)) return found;
  // 覚えた字に「（かな）」が入っている: ルビの直し（「麗々（れいれい）」が「麗々」の上のルビになったなど）で
  // かっこが見えなくなったかもしれないので、かっこの読みを除いて探し直す（覚えた字の端で切れたかっこも除く）。
  // 半角の (かな) は、本文のルビを全角にそろえる前（2026-12）に挟んだ栞に残っている
  const loose = sameDash(s.excerpt)
    .replace(/\(/g, "（")
    .replace(/\)/g, "）")
    .replace(READING_IN_BRACKETS_G, "")
    .replace(/^[ぁ-んァ-ヺー、・ゝゞヽヾ]*）/, "")
    .replace(/（[ぁ-んァ-ヺー、・ゝゞヽヾ]*$/, "")
    .slice(0, MATCH_CHARS);
  if (loose.length < 4) return null;
  return search(loose, (line) => {
    const vis = sameDash(stripRuby(line));
    const idx = visibleIndices(line);
    let text = "";
    const map: number[] = [];
    let k = 0;
    for (const m of vis.matchAll(READING_IN_BRACKETS_G)) {
      const at = m.index ?? 0;
      for (; k < at; k++) {
        text += vis[k];
        map.push(idx[k]);
      }
      k = at + m[0].length;
    }
    for (; k < vis.length; k++) {
      text += vis[k];
      map.push(idx[k]);
    }
    return { vis: text, idx: map };
  });
}

const READING_IN_BRACKETS_G = /（[ぁ-んァ-ヺー、・ゝゞヽヾ]+）/g;

/** 栞の字の、画面の上の四角と、その行の要素 */
export function shioriRect(
  root: ParentNode,
  pos: ShioriPos,
  line: string,
  ranges: MarkRange[] | undefined,
): { rect: DOMRect; lineEl: HTMLElement } | null {
  const lineEl = root.querySelector<HTMLElement>(`[data-si="${pos.si}"][data-li="${pos.li}"]`);
  if (!lineEl) return null;
  const map = visibleMap(line, ranges);
  let v = map.findIndex((i) => i >= pos.offset);
  if (v < 0) v = Math.max(0, map.length - 1);
  const rect = charRectAt(lineEl, v);
  return rect ? { rect, lineEl } : null;
}

/** 点を順に試して、条件に合う最初の字（画面のいちばん上の行・いちばん右の列を探すのに使う） */
export function firstTextAt(points: [number, number][], accept: (r: DOMRect) => boolean): PickPoint | null {
  for (const [x, y] of points) {
    const p = pointAt(x, y);
    if (!p) continue;
    const r = charRectAt(p.el, p.v);
    if (r && accept(r)) return p;
  }
  return null;
}
