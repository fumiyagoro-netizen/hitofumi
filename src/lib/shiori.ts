/**
 * 栞: 読みかけの場所を「何章の何行目の何字目」で覚え、次に開いたときにそこを開く。
 *
 * - 読む画面を離れたときに、そのとき画面のいちばん上にあった行（縦読みならページの最初の列）に挟まる
 * - 一覧やバーで飛んで、そこで読み進めずに離れたときは動かさない
 * - 前に戻って読み返していたときも動かさない（栞は先へだけ進む）
 * - 読み終えたら外す
 *
 * 位置は元の文字列（ルビの読みも数える）で持つ。本文が変わったときや、読みやすく版と原文を
 * 入れ替えたときは、そこから先の字（excerpt）で探し直す。
 */
import { dropRubyMarks, rubyGroups, stripRuby, unmarkedIndex, visibleIndices } from "@/lib/ruby";
import { visibleMap, type MarkRange, type TextKind } from "@/lib/highlight";
import { charRectAt, pointAt, type PickPoint } from "@/lib/text-pick";
import type { Shiori } from "@/lib/storage";

export interface ShioriPos {
  si: number;
  li: number;
  offset: number;
}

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

/** 栞の位置を、いま読んでいる本文の中で見つける（見つからなければ null） */
export function locateShiori(s: Shiori, kinds: TextKind[], sectionLines: string[][]): ShioriPos | null {
  const si = s.sectionIndex;
  const lines = sectionLines[si];
  if (!lines) return null;
  const want = s.excerpt.slice(0, MATCH_CHARS);

  // 同じ本文なら、覚えた位置にそのまま
  if (kinds[si] === s.text) {
    const line = lines[s.line];
    if (line != null && s.offset <= line.length && (!want || excerptAt(line, s.offset, want.length) === want)) {
      return { si, li: s.line, offset: s.offset };
    }
    // ルビの｜を足す前に挟んだ栞: ｜を外した行で同じ位置に同じ字があれば、｜を足した行の位置に直す
    if (line != null && want && line.includes("｜")) {
      const plain = dropRubyMarks(line);
      if (plain !== line && s.offset <= plain.length && excerptAt(plain, s.offset, want.length) === want) {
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
  const ratio = s.line / Math.max(1, lines.length);
  const search = (needle: string, view: (line: string) => { vis: string; idx: number[] }): ShioriPos | null => {
    let best: ShioriPos | null = null;
    let bestD = Infinity;
    lines.forEach((line, li) => {
      const { vis, idx } = view(line);
      for (let v = vis.indexOf(needle); v >= 0; v = vis.indexOf(needle, v + 1)) {
        const offset = idx[v] ?? 0;
        const d = Math.abs(li / lines.length - ratio) + Math.abs(offset - s.offset) * 1e-9;
        if (d < bestD) {
          bestD = d;
          best = { si, li, offset };
        }
      }
    });
    return best;
  };
  const found = search(want, (line) => ({ vis: stripRuby(line), idx: visibleIndices(line) }));
  if (found || !/[（）()]/.test(want)) return found;
  // 覚えた字に「（かな）」が入っている: ルビの直し（「麗々（れいれい）」が「麗々」の上のルビになったなど）で
  // かっこが見えなくなったかもしれないので、かっこの読みを除いて探し直す（覚えた字の端で切れたかっこも除く）。
  // 半角の (かな) は、本文のルビを全角にそろえる前（2026-12）に挟んだ栞に残っている
  const loose = s.excerpt
    .replace(/\(/g, "（")
    .replace(/\)/g, "）")
    .replace(READING_IN_BRACKETS_G, "")
    .replace(/^[ぁ-んァ-ヶー、・]*）/, "")
    .replace(/（[ぁ-んァ-ヶー、・]*$/, "")
    .slice(0, MATCH_CHARS);
  if (loose.length < 4) return null;
  return search(loose, (line) => {
    const vis = stripRuby(line);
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

const READING_IN_BRACKETS_G = /（[ぁ-んァ-ヶー、・]+）/g;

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
