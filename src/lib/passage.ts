/**
 * 言い回しを直した本文の中で、前の本文から抜き書きした文に当たるところを探す。
 *
 * 栞と付箋は、挟んだ・貼ったところの字を覚えている。本文を直すと、その字のとおりには見つからなくなるので、
 * 「字の組み合わせがどれだけ重なるか」と「覚えた場所にどれだけ近いか」を合わせて、いちばん合うところを選ぶ。
 * どこにもはっきり合わなければ null（違う文に印をつけない）。
 */
import { stripRuby, visibleIndices } from "@/lib/ruby";

export interface PassageHint {
  /** 覚えた章・行・行の中の位置（章だけのこともある） */
  si: number;
  li?: number;
  offset?: number;
  /** 作品の中のどこか（0〜1） */
  ratio?: number;
}

/** 印のまわりの、画面に見えている字。短い文（「はい」「った。」など）でも場所を見分けるために覚えておく */
export interface PassageContext {
  before: string;
  after: string;
}

const BEFORE = 40;
const AFTER = 40;

/** 章の中の範囲（行と行の中の位置。end は含まない）の前後の字 */
export function contextOf(lines: string[], startLine: number, start: number, endLine: number, end: number): PassageContext {
  let before = stripRuby((lines[startLine] ?? "").slice(0, start));
  for (let li = startLine - 1; li >= 0 && before.length < BEFORE; li--) before = stripRuby(lines[li]).trim() + before;
  let after = stripRuby((lines[endLine] ?? "").slice(end));
  for (let li = endLine + 1; li < lines.length && after.length < AFTER; li++) after += stripRuby(lines[li]).trim();
  return { before: before.slice(-BEFORE), after: after.slice(0, AFTER) };
}

export interface Passage {
  si: number;
  startLine: number;
  start: number;
  endLine: number;
  /** 含まない */
  end: number;
  /** 合っている度合い（0〜1） */
  score: number;
}

const READING = /（[ぁ-んァ-ヺー、・ゝゞヽヾ]+）|\([ぁ-んァ-ヺー、・ゝゞヽヾ]+\)/g;
const KANJI = /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF々]/;
const LETTER = /[\p{L}\p{N}ー]/u;
/** 旧仮名・小さい字・カタカナの違いをなくす */
const FOLD: Record<string, string> = {
  ゐ: "い", ゑ: "え", を: "お", は: "わ", ひ: "い", ふ: "う", へ: "え", ほ: "お", ぢ: "じ", づ: "ず",
  っ: "つ", ゃ: "や", ゅ: "ゆ", ょ: "よ", ぁ: "あ", ぃ: "い", ぅ: "う", ぇ: "え", ぉ: "お", ゎ: "わ",
};

/** 比べる字にそろえる（比べない字は空） */
function fold(c: string): string {
  if (!LETTER.test(c)) return "";
  const h = c >= "ァ" && c <= "ヶ" ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c;
  return FOLD[h] ?? h;
}

/** 文の切れ目（この字のあと）に使う字 */
const STOP = /[。！？!?」』）)、\s　―…]/;

interface Flat {
  text: string;
  si: number[];
  li: number[];
  pos: number[];
}

/** 章をまたいで [from, to)（元の字の数で数えた場所）の行を、比べる字だけにしてつなぐ */
function flatten(sectionLines: string[][], from: number, to: number): Flat {
  const out: Flat = { text: "", si: [], li: [], pos: [] };
  const chars: string[] = [];
  let n = 0;
  for (let si = 0; si < sectionLines.length && n < to; si++) {
    for (let li = 0; li < sectionLines[si].length && n < to; li++) {
      const line = sectionLines[si][li];
      const end = n + line.length + 1;
      if (end > from) {
        for (const p of visibleIndices(line)) {
          const c = fold(line[p]);
          if (!c) continue;
          chars.push(c);
          out.si.push(si);
          out.li.push(li);
          out.pos.push(p);
        }
      }
      n = end;
    }
  }
  out.text = chars.join("");
  return out;
}

/** 抜き書きを比べる字だけにする */
export function foldText(text: string): string {
  let out = "";
  for (const c of text.replace(READING, "")) out += fold(c);
  return out;
}

interface Hit {
  at: number;
  score: number;
  /** 場所の近さも合わせた点 */
  total: number;
}

/** 字の組（2字つづき と 漢字1字）の重なりがいちばん大きい窓。near は場所から引く点 */
function bestWindow(needle: string, text: string, near: (i: number) => number): { best: Hit | null; second: number } {
  const need = new Map<string, number>();
  const add = (k: string) => need.set(k, (need.get(k) ?? 0) + 1);
  for (let i = 0; i < needle.length; i++) {
    if (KANJI.test(needle[i])) add(needle[i]);
    if (i + 1 < needle.length) add(needle.slice(i, i + 2));
  }
  const ids = new Map<string, number>();
  const want: number[] = [];
  for (const [k, v] of need) {
    ids.set(k, want.length);
    want.push(v);
  }
  // どこにでもある組は軽く、めずらしい組は重く
  const n = text.length;
  const one = new Int32Array(n).fill(-1);
  const two = new Int32Array(n).fill(-1);
  const seen = new Float64Array(want.length);
  for (let i = 0; i < n; i++) {
    const a = ids.get(text[i]);
    if (a != null) seen[(one[i] = a)]++;
    const b = i + 1 < n ? ids.get(text[i] + text[i + 1]) : undefined;
    if (b != null) seen[(two[i] = b)]++;
  }
  const weight = want.map((_, k) => Math.log(1 + n / (seen[k] + 1)));
  const full = want.reduce((s, v, k) => s + v * weight[k], 0);
  if (!full) return { best: null, second: 0 };

  const w = Math.min(n, Math.round(needle.length * 1.15) + 2);
  const have = new Int32Array(want.length);
  let sum = 0;
  const put = (k: number) => {
    if (k >= 0 && ++have[k] <= want[k]) sum += weight[k];
  };
  const drop = (k: number) => {
    if (k >= 0 && have[k]-- <= want[k]) sum -= weight[k];
  };
  for (let i = 0; i < w; i++) {
    put(one[i]);
    if (i + 1 < w) put(two[i]);
  }
  const totals = new Float64Array(Math.max(1, n - w + 1));
  let best: Hit | null = null;
  for (let i = 0; ; i++) {
    const score = sum / full;
    const total = score - near(i);
    totals[i] = total;
    if (!best || total > best.total) best = { at: i, score, total };
    if (i + w >= n) break;
    drop(one[i]);
    drop(two[i]);
    put(one[i + w]);
    put(two[i + w - 1]);
  }
  let second = -1;
  for (let i = 0; i < totals.length; i++) if (Math.abs(i - best.at) > w * 0.8 && totals[i] > second) second = totals[i];
  return { best, second };
}

/** needle と text[from, to) の字を対応させ、needle の [a, b) に当たる場所を返す */
function align(needle: string, text: string, from: number, to: number, a: number, b: number): { start: number; end: number } | null {
  const m = needle.length;
  const n = to - from;
  const GAP = -0.6;
  const row = n + 1;
  const score = new Float64Array((m + 1) * row);
  const back = new Uint8Array((m + 1) * row); // 1 斜め, 2 needle を飛ばす, 3 text を飛ばす
  for (let i = 1; i <= m; i++) {
    score[i * row] = i * GAP;
    back[i * row] = 2;
    const kanji = KANJI.test(needle[i - 1]);
    for (let j = 1; j <= n; j++) {
      const same = needle[i - 1] === text[from + j - 1];
      const d = score[(i - 1) * row + j - 1] + (same ? (kanji ? 3 : 1.5) : -1);
      const u = score[(i - 1) * row + j] + GAP;
      const l = score[i * row + j - 1] + GAP;
      const s = Math.max(d, u, l);
      score[i * row + j] = s;
      back[i * row + j] = s === d ? 1 : s === u ? 2 : 3;
    }
  }
  let j = 0;
  for (let k = 1; k <= n; k++) if (score[m * row + k] > score[m * row + j]) j = k;
  let i = m;
  const pair = new Int32Array(m).fill(-1);
  while (i > 0 && j >= 0) {
    const step = back[i * row + j];
    if (step === 1) {
      if (needle[i - 1] === text[from + j - 1]) pair[i - 1] = from + j - 1;
      i--;
      j--;
    } else if (step === 2) i--;
    else j--;
  }
  // 頭と終わりの、対応しなかった字の分だけ外へ広げる（前後の文脈があれば、そこは越えない）
  let first = a;
  while (first < b && pair[first] < 0) first++;
  let last = b - 1;
  while (last >= a && pair[last] < 0) last--;
  let prev = a - 1;
  while (prev >= 0 && pair[prev] < 0) prev--;
  let next = b;
  while (next < m && pair[next] < 0) next++;
  const low = prev >= 0 ? pair[prev] + 1 : from;
  const high = next < m ? pair[next] : to;
  if (first >= b) {
    // 範囲の字はひとつも対応しなかったが、前後は対応した: そのあいだ
    if (prev < 0 || next >= m || high <= low) return null;
    return { start: low, end: high };
  }
  return { start: Math.max(low, pair[first] - (first - a)), end: Math.min(high, pair[last] + 1 + (b - 1 - last)) };
}

/** 場所の近さで引く点の大きさ */
const FAR = 0.22;

/**
 * text（画面に見えている字の抜き書き）に当たるところを探す。
 * まず覚えた場所のまわり、なければ作品全体から。
 * context（前後の字）があれば、それも合わせて探す。
 * nearest なら、はっきり合うところがなくても、覚えた場所のすぐ近くでいちばん似たところを返す（栞用。どのみち近くを開くので）
 */
export function findPassage(
  text: string,
  sectionLines: string[][],
  hint: PassageHint,
  context?: PassageContext,
  nearest = false,
): Passage | null {
  const body = foldText(text).slice(0, 400);
  // 前後の字は、短い文を見分けるのに要る分だけ使う
  const extra = Math.max(16, 48 - body.length);
  const before = context ? foldText(context.before).slice(-Math.ceil(extra / 2)) : "";
  const after = context ? foldText(context.after).slice(0, Math.ceil(extra / 2)) : "";
  const needle = before + body + after;
  if (needle.length < 4 || !body) return null;
  const starts: number[] = [];
  let total = 0;
  for (const lines of sectionLines) {
    starts.push(total);
    for (const line of lines) total += line.length + 1;
  }
  // 覚えた場所（元の字の数で数えたところ）
  const aims: number[] = [];
  const own = sectionLines[hint.si];
  if (own && hint.li != null && hint.li < own.length) {
    let n = starts[hint.si];
    for (let i = 0; i < hint.li; i++) n += own[i].length + 1;
    aims.push(n + Math.min(hint.offset ?? 0, own[hint.li].length));
  }
  if (hint.ratio != null) aims.push(hint.ratio * total);

  const reach = Math.max(3000, total * 0.05);
  const tries: [number, number][] = [];
  if (aims.length) tries.push([Math.min(...aims) - reach, Math.max(...aims) + reach]);
  else if (own) tries.push([starts[hint.si], starts[hint.si + 1] ?? total]);
  tries.push([0, total]);

  let guess: Passage | null = null;
  for (const [from, to] of tries) {
    const flat = flatten(sectionLines, from, to);
    if (flat.text.length < needle.length * 0.5) continue;
    // 場所を、つないだ字の番号に直す
    const at = aims.map((a) => {
      let lo = 0;
      let hi = flat.text.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        let raw = starts[flat.si[mid]] + flat.pos[mid];
        raw += lineStart(sectionLines[flat.si[mid]], flat.li[mid]);
        if (raw < a) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    });
    const near = at.length ? (i: number) => FAR * Math.min(1, Math.min(...at.map((a) => Math.abs(i - a))) / reach) : () => 0;
    const { best, second } = bestWindow(needle, flat.text, near);
    if (!best) continue;
    const margin = best.total - second;
    // 覚えた場所がわからないとき（位置のない古い付箋）は、はっきり合うときだけ
    const sure = at.length
      ? best.score >= 0.6 || (best.score >= 0.42 && margin >= 0.06) || (best.score >= 0.3 && margin >= 0.12)
      : best.score >= 0.7 || (best.score >= 0.5 && margin >= 0.15);
    const maybe = nearest && at.length > 0 && !guess && best.score >= 0.15 && near(best.at) <= FAR * 0.5;
    if (!sure && !maybe) continue;
    const pad = Math.round(needle.length * 0.5) + 4;
    const w = Math.round(needle.length * 1.15) + 2;
    const a = align(needle, flat.text, Math.max(0, best.at - pad), Math.min(flat.text.length, best.at + w + pad), before.length, before.length + body.length);
    if (!a || a.end <= a.start) continue;
    const found = toPassage(sectionLines, flat, a.start, a.end - 1, best.score);
    if (sure) return found;
    guess = found;
  }
  return guess;
}

const lineStartCache = new WeakMap<string[], number[]>();
function lineStart(lines: string[], li: number): number {
  let c = lineStartCache.get(lines);
  if (!c) {
    c = [];
    let n = 0;
    for (const line of lines) {
      c.push(n);
      n += line.length + 1;
    }
    lineStartCache.set(lines, c);
  }
  return c[li];
}

/** 端が文や句の切れ目のすぐそばなら、切れ目に合わせる */
const SNAP = 6;

function toPassage(sectionLines: string[][], flat: Flat, first: number, last: number, score: number): Passage {
  const si = flat.si[first];
  while (last > first && flat.si[last] !== si) last--; // 章はまたがない
  const startLine = flat.li[first];
  const endLine = flat.li[last];
  const head = sectionLines[si][startLine];
  const tail = sectionLines[si][endLine];
  let start = flat.pos[first];
  let end = flat.pos[last] + 1;

  const isHead = (p: number) => p === 0 || (STOP.test(head[p - 1]) && !STOP.test(head[p] ?? "")) || /[「『（]/.test(head[p] ?? "");
  for (let d = 0; d <= SNAP; d++) {
    if (start - d >= 0 && isHead(start - d)) {
      start -= d;
      break;
    }
    if (start + d < head.length && (startLine < endLine || start + d < end) && isHead(start + d)) {
      start += d;
      break;
    }
  }
  const isTail = (p: number) => p >= tail.length || (p > 0 && STOP.test(tail[p - 1]) && !STOP.test(tail[p]));
  for (let d = 0; d <= SNAP; d++) {
    if (isTail(end + d)) {
      end = Math.min(tail.length, end + d);
      break;
    }
    if (end - d > (startLine < endLine ? 0 : start) && isTail(end - d)) {
      end -= d;
      break;
    }
  }
  while (start < head.length && /[\s　]/.test(head[start])) start++;
  return { si, startLine, start, endLine, end, score };
}
