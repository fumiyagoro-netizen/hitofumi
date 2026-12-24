/**
 * 本文のルビの｜（src/lib/ruby.tsx の「｜親字（よみ）」）をスクリプトで扱う。
 *
 * 本文のルビには 2 つの書き方がある（docs/SPEC.md「ルビの書き方」）:
 * - 「漢字（かな）」: かっこの直前に続く漢字 1〜15 字が親字
 * - 「｜親字（かな）」: ｜からかっこまでが親字。｜は画面に出ない
 * 字の範囲は ruby.tsx の KANJI・READING・RUBY_SOURCE と同じにしてある。ruby.tsx を変えたらここも合わせる。
 *
 * API に本文を渡す前、モデルが返した引用を本文と比べる前は、｜を外す（dropRubyMarks）。
 * 作品ファイルに書き戻す本文（sections[].original / readable）からは外さない。
 */

export const KANJI = "\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF";
export const READING = "ぁ-んァ-ヺー、・ゝゞヽヾ";
/** ルビの｜（後ろに 1〜20 字の親字と（よみ）が続くもの）。後ろにルビの続かない｜はふつうの字 */
const MARK_SOURCE = `｜(?=[^｜（）\\n]{1,20}（[${READING}]+）)`;
const UNMARKED_BASE = new RegExp(`^[${KANJI}]{1,15}$`);
const IS_KANJI = new RegExp(`[${KANJI}]`);
const MARKED_PAIR = new RegExp(`^([^｜（）\\n]{1,20})（[${READING}]+）`);

/** ルビの｜だけを外す（読みのかっこは残す）。src/lib/ruby.tsx の dropRubyMarks と同じ結果 */
export function dropRubyMarks(text) {
  if (!text || !text.includes("｜")) return text;
  return text.replace(new RegExp(MARK_SOURCE, "g"), "");
}

/** text の中のルビの｜の位置 */
function markPositions(text) {
  const marks = new Set();
  if (text.includes("｜")) for (const m of text.matchAll(new RegExp(MARK_SOURCE, "g"))) marks.add(m.index);
  return marks;
}

/**
 * ルビの｜を外し（skipSpace なら空白・改行も外し）た文字列と、その各字が text の何字目か。
 * map の長さは out.length + 1（最後は text.length）
 */
function unmarked(text, skipSpace) {
  const marks = markPositions(text);
  let out = "";
  const map = [];
  for (let i = 0; i < text.length; i++) {
    if (marks.has(i) || (skipSpace && /\s/.test(text[i]))) continue;
    out += text[i];
    map.push(i);
  }
  map.push(text.length);
  return { out, map, marks };
}

/**
 * ルビの｜を無視して text の中を探す関数を返す: (needle, from = 0) => text での位置（無ければ -1）。
 * needle の｜も外して比べる。from は text での探し始めの位置。skipSpace なら空白・改行も無視する。
 * 見つかった字が｜のすぐ後ろ（親字の頭）なら、｜の位置を返す（そこで切っても｜と親字が離れない）。
 * 同じ text を何度も探すときは、この関数を 1 度作って使い回す
 */
export function rubyMarkSearcher(text, { skipSpace = false } = {}) {
  const { out, map, marks } = unmarked(text, skipSpace);
  return (needle, from = 0) => {
    if (!needle) return -1;
    let want = dropRubyMarks(needle);
    if (skipSpace) want = want.replace(/\s+/g, "");
    if (!want) return -1;
    // from 以降の最初の字（map は増える一方なので二分探索）
    let lo = 0, hi = map.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (map[mid] < from) lo = mid + 1;
      else hi = mid;
    }
    const k = out.indexOf(want, lo);
    if (k < 0) return -1;
    const pos = map[k];
    return pos - 1 >= from && marks.has(pos - 1) ? pos - 1 : pos;
  };
}

/** rubyMarkSearcher(text, opts)(needle, from) を 1 回だけ使うとき */
export function indexIgnoringRubyMarks(text, needle, from = 0, opts = {}) {
  return rubyMarkSearcher(text, opts)(needle, from);
}

/**
 * 青空文庫のルビ「親字 X（よみ Y）」の前に｜を付けるか。
 * 印のない「漢字（かな）」では親字がずれるとき（X の直前が漢字・X に漢字でない字が入る・X が 16 字以上）に付ける。
 * ただし「｜X（Y）」としても読めないとき（X が 21 字以上・Y にかな以外が入る）は付けない（｜が画面に出てしまうため）。
 * prev は X の直前の字（行頭なら ""）、pair は X から始まる文字列（"X（Y）…"）
 */
export function needsRubyMark(prev, pair) {
  const m = pair.match(MARKED_PAIR);
  if (!m) return false;
  return !(UNMARKED_BASE.test(m[1]) && !(prev && IS_KANJI.test(prev)));
}
