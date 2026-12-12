/**
 * 付箋を貼るときに、指・マウスの下にある本文の字を見つける。
 * 本文の行は data-si（章）と data-li（行）を持つ要素で描いてある。字は「画面に見えている字」
 * （ルビの読みを除く）で数え、元の文字列の位置へは highlight.tsx の visibleMap で直す。
 */

export interface PickPoint {
  /** 章 */
  si: number;
  /** 行 */
  li: number;
  /** 行の中の、見えている字の番号 */
  v: number;
  el: HTMLElement;
}

/** 行の中の、見えている字の入ったテキスト（ルビの読みは除く） */
function visibleTextNodes(el: HTMLElement): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("rt, rp") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  return out;
}

function distance(x: number, y: number, r: DOMRect): number {
  const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
  const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
  return Math.hypot(dx, dy);
}

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (p) return { node: p.offsetNode, offset: p.offset };
  }
  if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y);
    if (r) return { node: r.startContainer, offset: r.startOffset };
  }
  return null;
}

/** 行の中で、点にいちばん近い字。遠すぎれば -1 */
function charIn(el: HTMLElement, x: number, y: number, reach: number): number {
  const nodes = visibleTextNodes(el);
  const range = document.createRange();
  const rectOf = (node: Text, i: number) => {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    return range.getBoundingClientRect();
  };

  // 速い道: 文字の位置の API が指した字の前後を見る
  const caret = caretAt(x, y);
  if (caret && caret.node.nodeType === Node.TEXT_NODE) {
    let before = 0;
    for (const node of nodes) {
      if (node === caret.node) {
        for (const i of [caret.offset, caret.offset - 1]) {
          if (i >= 0 && i < node.data.length && distance(x, y, rectOf(node, i)) === 0) return before + i;
        }
        break;
      }
      before += node.data.length;
    }
  }

  // ふつうの道: 近くにある字をひとつずつ測る
  let best = -1;
  let bestD = reach;
  let before = 0;
  for (const node of nodes) {
    range.selectNodeContents(node);
    const near = Array.from(range.getClientRects()).some((r) => distance(x, y, r) <= bestD);
    if (near) {
      for (let i = 0; i < node.data.length; i++) {
        const d = distance(x, y, rectOf(node, i));
        if (d < bestD || (d === bestD && best < 0)) {
          bestD = d;
          best = before + i;
          if (d === 0) return best;
        }
      }
    }
    before += node.data.length;
  }
  return best;
}

/** 点の下（なければ少し近く）にある本文の字 */
export function pointAt(x: number, y: number): PickPoint | null {
  // 指は太いので、真下に行がなければ近くも見る
  const offsets: [number, number][] = [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [14, 0], [-14, 0], [0, 14], [0, -14]];
  for (const [dx, dy] of offsets) {
    const el = document.elementFromPoint(x + dx, y + dy)?.closest<HTMLElement>("[data-li]");
    if (!el) continue;
    const v = charIn(el, x, y, 28);
    if (v < 0) continue;
    return { si: Number(el.dataset.si), li: Number(el.dataset.li), v, el };
  }
  return null;
}

/** 行の中の、見えている字 v の前（end なら後ろ）の DOM の位置 */
function domPos(el: HTMLElement, v: number, end: boolean): { node: Node; offset: number } | null {
  let before = 0;
  const nodes = visibleTextNodes(el);
  for (const node of nodes) {
    const len = node.data.length;
    if (end ? v <= before + len : v < before + len) return { node, offset: v - before };
    before += len;
  }
  const last = nodes[nodes.length - 1];
  return last ? { node: last, offset: last.data.length } : null;
}

/** 行の中の、見えている字 v の画面の上の四角 */
export function charRectAt(el: HTMLElement, v: number): DOMRect | null {
  const p = domPos(el, v, false);
  if (!p || p.node.nodeType !== Node.TEXT_NODE) return null;
  const len = (p.node as Text).data.length;
  if (p.offset >= len) return null;
  const range = document.createRange();
  range.setStart(p.node, p.offset);
  range.setEnd(p.node, p.offset + 1);
  const rects = range.getClientRects();
  return rects.length > 0 ? rects[0] : range.getBoundingClientRect();
}

/** 選んでいるところを、本文の上に付箋と同じ色で見せる（対応していないブラウザでは見せない） */
type HighlightCtor = new (...ranges: Range[]) => object;
const HIGHLIGHT = "hitofumi-pick";

export function showPick(a: PickPoint, b: PickPoint) {
  const registry = (globalThis.CSS as unknown as { highlights?: Map<string, object> } | undefined)?.highlights;
  const Highlight = (globalThis as unknown as { Highlight?: HighlightCtor }).Highlight;
  if (!registry || !Highlight) return;
  const [from, to] = a.li < b.li || (a.li === b.li && a.v <= b.v) ? [a, b] : [b, a];
  const s = domPos(from.el, from.v, false);
  const e = domPos(to.el, to.v + 1, true);
  if (!s || !e) return;
  const range = document.createRange();
  try {
    range.setStart(s.node, s.offset);
    range.setEnd(e.node, e.offset);
  } catch {
    return;
  }
  registry.set(HIGHLIGHT, new Highlight(range));
}

export function clearPick() {
  (globalThis.CSS as unknown as { highlights?: Map<string, object> } | undefined)?.highlights?.delete(HIGHLIGHT);
}

const SENTENCE_END = "。！？!?";
const SENTENCE_CLOSE = "」』）)】〉》";

/** 見えている字の並び t で、v の字を含む一文の範囲 [a, b) */
export function sentenceAt(t: string, v: number): [number, number] {
  const cuts = [0];
  for (let i = 0; i < t.length; i++) {
    if (!SENTENCE_END.includes(t[i])) continue;
    let j = i + 1;
    while (j < t.length && (SENTENCE_END.includes(t[j]) || SENTENCE_CLOSE.includes(t[j]))) j++;
    cuts.push(j);
    i = j - 1;
  }
  cuts.push(t.length);
  let a = 0;
  let b = t.length;
  for (let k = 0; k < cuts.length - 1; k++) {
    if (v >= cuts[k] && v < cuts[k + 1]) {
      a = cuts[k];
      b = cuts[k + 1];
      break;
    }
  }
  while (a < b && /[\s　]/.test(t[a])) a++;
  while (b > a && /[\s　]/.test(t[b - 1])) b--;
  return a < b ? [a, b] : [v, v + 1];
}
