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
  /** 段落を分ける前に覚えた行なら、同じ段落だったいちばん後ろの行 */
  last?: number;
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

/** 字ごとの fold の結果（0 はまだ、1 は比べない字） */
const foldTable = new Uint16Array(65536);
function foldUnit(code: number): number {
  let v = foldTable[code];
  if (!v) {
    const c = fold(String.fromCharCode(code));
    v = foldTable[code] = c ? c.charCodeAt(0) : 1;
  }
  return v;
}

const isKanji = (code: number) =>
  (code >= 0x4e00 && code <= 0x9fff) || (code >= 0x3400 && code <= 0x4dbf) || (code >= 0xf900 && code <= 0xfaff) || code === 0x3005;

/** 作品全体の、比べる字だけをつないだもの。何字目がどの章・行・位置かも持つ */
interface Flat {
  codes: Uint16Array;
  si: Uint16Array;
  li: Uint32Array;
  pos: Uint32Array;
  /** 作品の頭から、元の字（ルビや記号も入れて）で数えた場所 */
  raw: Uint32Array;
  /** 章の始まり（元の字で数えた場所）と、作品全体の長さ */
  starts: number[];
  total: number;
}

const flats = new WeakMap<string[][], Flat>();

/** 栞や付箋を何枚探しても、本文をつなぐのは 1 回で済ませる */
function flatten(sectionLines: string[][]): Flat {
  const known = flats.get(sectionLines);
  if (known) return known;
  const starts: number[] = [];
  let total = 0;
  for (const lines of sectionLines) {
    starts.push(total);
    for (const line of lines) total += line.length + 1;
  }
  const codes = new Uint16Array(total);
  const si = new Uint16Array(total);
  const li = new Uint32Array(total);
  const pos = new Uint32Array(total);
  const raw = new Uint32Array(total);
  let n = 0;
  let at = 0;
  sectionLines.forEach((lines, s) =>
    lines.forEach((line, l) => {
      for (const p of visibleIndices(line)) {
        const code = foldUnit(line.charCodeAt(p));
        if (code === 1) continue;
        codes[n] = code;
        si[n] = s;
        li[n] = l;
        pos[n] = p;
        raw[n] = at + p;
        n++;
      }
      at += line.length + 1;
    }),
  );
  const flat: Flat = {
    codes: codes.slice(0, n),
    si: si.slice(0, n),
    li: li.slice(0, n),
    pos: pos.slice(0, n),
    raw: raw.slice(0, n),
    starts,
    total,
  };
  flats.set(sectionLines, flat);
  return flat;
}

/** 元の字で数えた場所 raw より前にある字の数 */
function countBefore(flat: Flat, raw: number): number {
  let lo = 0;
  let hi = flat.raw.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (flat.raw[mid] < raw) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** 抜き書きを比べる字だけにする */
export function foldText(text: string): string {
  const plain = text.replace(READING, "");
  let out = "";
  for (let i = 0; i < plain.length; i++) {
    const code = foldUnit(plain.charCodeAt(i));
    if (code !== 1) out += String.fromCharCode(code);
  }
  return out;
}

interface Hit {
  at: number;
  score: number;
  /** 場所の近さも合わせた点 */
  total: number;
}

/** 字の番号を引く表（使ったところだけ、終わりに 0 へ戻す） */
const slot = new Uint16Array(65536);

/**
 * codes[from, to) の中で、字の組（2字つづき と 漢字1字）の重なりがいちばん大きい窓。
 * aims（覚えた場所）から reach 離れるまで、離れるほど点を引く
 */
function bestWindow(
  needle: Uint16Array,
  codes: Uint16Array,
  from: number,
  to: number,
  aims: number[],
  reach: number,
  nearby = 0,
): { best: Hit | null; second: number } {
  const n = to - from;
  const m = needle.length;
  if (n <= 0) return { best: null, second: 0 };
  // needle の字に番号をふり、組（漢字1字・2字つづき）が要る数を数える
  let kinds = 0;
  for (let i = 0; i < m; i++) if (!slot[needle[i]]) slot[needle[i]] = ++kinds;
  const single = new Int32Array(kinds + 1).fill(-1);
  const pair = new Int32Array((kinds + 1) * (kinds + 1)).fill(-1);
  const want: number[] = [];
  const need = (table: Int32Array, key: number) => {
    if (table[key] < 0) {
      table[key] = want.length;
      want.push(1);
    } else want[table[key]]++;
  };
  for (let i = 0; i < m; i++) {
    if (isKanji(needle[i])) need(single, slot[needle[i]]);
    if (i + 1 < m) need(pair, slot[needle[i]] * (kinds + 1) + slot[needle[i + 1]]);
  }
  const one = new Int32Array(n).fill(-1);
  const two = new Int32Array(n).fill(-1);
  const seen = new Float64Array(want.length);
  for (let i = 0; i < n; i++) {
    const a = slot[codes[from + i]];
    if (!a) continue;
    if (single[a] >= 0) seen[(one[i] = single[a])]++;
    const b = i + 1 < n ? slot[codes[from + i + 1]] : 0;
    const k = b ? pair[a * (kinds + 1) + b] : -1;
    if (k >= 0) seen[(two[i] = k)]++;
  }
  for (let i = 0; i < m; i++) slot[needle[i]] = 0;

  // どこにでもある組は軽く、めずらしい組は重く
  const weight = want.map((_, k) => Math.log(1 + n / (seen[k] + 1)));
  const full = want.reduce((s, v, k) => s + v * weight[k], 0);
  if (!full) return { best: null, second: 0 };

  const w = Math.min(n, windowSize(m));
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
  const totals = new Float64Array(n - w + 1);
  const best: Hit = { at: -1, score: 0, total: -Infinity };
  for (let i = 0; ; i++) {
    const score = sum / full;
    const total = score - farness(from + i, aims, reach, nearby);
    totals[i] = total;
    if (total > best.total) {
      best.at = i;
      best.score = score;
      best.total = total;
    }
    if (i + w >= n) break;
    drop(one[i]);
    drop(two[i]);
    put(one[i + w]);
    put(two[i + w - 1]);
  }
  let second = -1;
  for (let i = 0; i < totals.length; i++) if (Math.abs(i - best.at) > w * 0.8 && totals[i] > second) second = totals[i];
  return { best: { ...best, at: from + best.at }, second };
}

const windowSize = (length: number) => Math.round(length * 1.15) + 2;

/** 覚えた場所から離れている分の、引く点 */
function farness(i: number, aims: number[], reach: number, nearby = 0): number {
  if (aims.length === 0) return 0;
  let d = Infinity;
  for (let k = 0; k < aims.length; k++) d = Math.min(d, Math.abs(i - aims[k]));
  return FAR * Math.min(1, d / reach) + nearby * Math.min(1, d / NEARBY_REACH);
}

/** needle と text[from, to) の字を対応させ、needle の [a, b) に当たる場所を返す */
function align(needle: Uint16Array, text: Uint16Array, from: number, to: number, a: number, b: number): { start: number; end: number } | null {
  const m = needle.length;
  const n = to - from;
  const GAP = -0.6;
  const row = n + 1;
  const score = new Float64Array((m + 1) * row);
  const back = new Uint8Array((m + 1) * row); // 1 斜め, 2 needle を飛ばす, 3 text を飛ばす
  for (let i = 1; i <= m; i++) {
    score[i * row] = i * GAP;
    back[i * row] = 2;
    const kanji = isKanji(needle[i - 1]);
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
/** 栞を探すとき、覚えた場所から NEARBY_REACH 字離れるまでに、さらに引く点（同じ章のよく似た文より、挟んだ段落を選ぶ） */
const NEARBY = 0.08;
const NEARBY_REACH = 800;
/** 栞を、覚えた場所から遠く離れたところに戻してよい点（これより低ければ見つからなかったことにし、読んだ割合で開く） */
const FAR_SCORE = 0.5;
/** 覚えた段落の中だけで探すときに、同じ段落だと認める点（章のほかのどの段落よりも似ていることも要る） */
const SAME_LINE_SCORE = 0.15;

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
  const joined = before + body + after;
  if (joined.length < 4 || !body) return null;
  const needle = Uint16Array.from(joined, (c) => c.charCodeAt(0));
  const flat = flatten(sectionLines);
  const { starts, total } = flat;
  // 覚えた場所（元の字の数で数えたところ）
  const places: number[] = [];
  const own = sectionLines[hint.si];
  if (own && hint.li != null && hint.li < own.length) {
    let n = starts[hint.si];
    for (let i = 0; i < hint.li; i++) n += own[i].length + 1;
    places.push(n + Math.min(hint.offset ?? 0, own[hint.li].length));
  }
  if (hint.ratio != null) places.push(hint.ratio * total);
  const aims = places.map((p) => countBefore(flat, p));

  const reach = Math.max(3000, total * 0.05);
  const tries: [number, number][] = [];
  if (places.length) tries.push([Math.min(...places) - reach, Math.max(...places) + reach]);
  else if (own) tries.push([starts[hint.si], starts[hint.si + 1] ?? total]);
  tries.push([0, total]);

  let guess: Passage | null = null;
  for (const [rawFrom, rawTo] of tries) {
    const from = countBefore(flat, rawFrom);
    const to = countBefore(flat, rawTo);
    if (to - from < needle.length * 0.5) continue;
    const { best, second } = bestWindow(needle, flat.codes, from, to, aims, reach, nearest ? NEARBY : 0);
    if (!best) continue;
    const margin = best.total - second;
    // 覚えた場所がわからないとき（位置のない古い付箋）は、はっきり合うときだけ
    const sure = aims.length
      ? best.score >= 0.6 || (best.score >= 0.42 && margin >= 0.06) || (best.score >= 0.24 && margin >= 0.09)
      : best.score >= 0.7 || (best.score >= 0.5 && margin >= 0.15);
    const maybe = nearest && aims.length > 0 && !guess && best.score >= 0.15 && farness(best.at, aims, reach) <= FAR * 0.5;
    if (!sure && !maybe) continue;
    // 近くに似たところがあったなら、作品全体から選び直すのは、はっきり合うときだけ
    if (guess && best.score < 0.6) continue;
    if (nearest && aims.length > 0 && farness(best.at, aims, reach) >= FAR && best.score < FAR_SCORE) continue;
    const pad = Math.round(needle.length * 0.5) + 4;
    const a = align(
      needle,
      flat.codes,
      Math.max(0, best.at - pad),
      Math.min(flat.codes.length, best.at + windowSize(needle.length) + pad),
      before.length,
      before.length + body.length,
    );
    if (!a || a.end <= a.start) continue;
    const found = toPassage(sectionLines, flat, a.start, a.end - 1, best.score);
    if (sure) return found;
    guess = found;
  }
  return guess ?? (own && hint.li != null ? inSameLine(body, context, sectionLines, flat, hint.si, hint.li, hint.last) : null);
}

/**
 * 言い回しがすっかり変わって文では見つからないとき、覚えた段落の中だけを、覚えている前後の字を全部使って探す。
 * 段落の数と順番を変えずに文を書き直した本文のため。段落がずれていれば、章のほかの段落のほうが似るので、null になる
 */
function inSameLine(
  body: string,
  context: PassageContext | undefined,
  sectionLines: string[][],
  flat: Flat,
  si: number,
  li: number,
  last = li,
): Passage | null {
  // 章の段落ごとの、比べる字の範囲
  const spans: [number, number][] = [];
  let raw = flat.starts[si];
  for (const line of sectionLines[si]) {
    spans.push([countBefore(flat, raw), countBefore(flat, raw + line.length)]);
    raw += line.length + 1;
  }
  if (!spans[li] || !spans[last]) return null;
  // 分ける前は 1 つの段落だったところは、つないで 1 つの段落として比べる
  const own: [number, number] = [spans[li][0], spans[last][1]];
  const [from, to] = own;
  const before = foldText(context?.before ?? "");
  const needle = Uint16Array.from(before + body + foldText(context?.after ?? ""), (c) => c.charCodeAt(0));
  if (to - from < 4) return null;
  const scoreIn = ([a, b]: [number, number]) => bestWindow(needle, flat.codes, a, b, [], 1).best?.score ?? 0;
  const score = scoreIn(own);
  if (score < SAME_LINE_SCORE || spans.some((span, i) => (i < li || i > last) && scoreIn(span) > score)) return null;
  const a = align(needle, flat.codes, from, to, before.length, before.length + body.length);
  return a && a.end > a.start ? toPassage(sectionLines, flat, a.start, a.end - 1, score) : null;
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
