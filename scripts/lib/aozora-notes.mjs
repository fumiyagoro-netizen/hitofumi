/**
 * 青空文庫の注記を本文から片付ける。
 *
 * - 外字の注記（※(「木＋無」、第3水準1-86-12)、※［＃「髟／胡」、U+9B0D、133-5］、※(ダイエレシス付きU小文字) など）は、
 *   その文字に置き換える。JIS X 0213 の面区点は iconv（EUC-JISX0213）で Unicode に直す。
 * - 外字にルビが付いた形（※（ひげ）［＃「髟／胡」、U+9B0D、133-6］）は「文字（ルビ）」にする。
 * - それ以外の［＃…］（改ページ、字下げ、「…」は底本では「…」、ルビの「…」は底本では…、「…」はママ など）は外す。
 *   注記だけの行は行ごと外す。
 * - 文字が決められない外字の注記はそのまま残し、unknown に入れて返す。
 *
 * 使い方:
 *   import { resolveAozoraNotes } from "./lib/aozora-notes.mjs";
 *   const { text, unknown } = resolveAozoraNotes(text);
 */
import { execFileSync } from "child_process";

// 面区点で表せない外字（説明だけのもの）
const NAMED = {
  "てへん＋発": "撥",
  "酉＋靈": "醽",
  "トキ": "トキ",
  "トモ": "トモ",
  "小書き平仮名ん": "ん",
  "感嘆符三つ": "！！！",
  "濁点付き小書き平仮名つ": "っ゙",
  "リガチャAE小文字": "æ",
  "リガチャAE大文字": "Æ",
  "リガチャOE小文字": "œ",
  "リガチャOE大文字": "Œ",
  // 大文字・小文字の書かれていない形（字の形のとおり）
  "リガチャAE": "Æ",
  "リガチャOE": "Œ",
};
// アクセント付きのラテン文字
const ACCENTS = {
  "アキュートアクセント付き": "́",
  "グレーブアクセント付き": "̀",
  "サーカムフレックスアクセント付き": "̂",
  "ダイエレシス付き": "̈",
  "チルダ付き": "̃",
  "セディラ付き": "̧",
  "リング付き": "̊",
  "マクロン付き": "̄",
  "ハーチェク付き": "̌",
  "キャロン付き": "̌",
  "ブリーブ付き": "̆",
  "オゴネク付き": "̨",
};

const jisCache = new Map();
/** JIS X 0213 の面区点（[面, 区, 点] の配列）を Unicode にまとめて直す */
function jisToUnicode(list) {
  const todo = list.filter((k) => !jisCache.has(k.join("-")));
  if (todo.length) {
    const bytes = [];
    for (const [men, ku, ten] of todo) {
      if (men === 2) bytes.push(0x8f);
      bytes.push(0xa0 + ku, 0xa0 + ten, 0x0a);
    }
    let out = [];
    try {
      out = execFileSync("iconv", ["-f", "EUC-JISX0213", "-t", "UTF-8"], { input: Buffer.from(bytes) }).toString("utf8").split("\n");
    } catch {
      // まとめて直せないときは1つずつ
      out = todo.map(([men, ku, ten]) => {
        try {
          const b = men === 2 ? [0x8f, 0xa0 + ku, 0xa0 + ten] : [0xa0 + ku, 0xa0 + ten];
          return execFileSync("iconv", ["-f", "EUC-JISX0213", "-t", "UTF-8"], { input: Buffer.from(b) }).toString("utf8");
        } catch {
          return "";
        }
      });
    }
    todo.forEach((k, i) => jisCache.set(k.join("-"), out[i] || ""));
  }
  return list.map((k) => jisCache.get(k.join("-")) || "");
}

/** 外字の説明（※ の後ろの括弧の中身、または［＃…］の中身）から文字を決める。決められなければ null */
function charOf(desc) {
  const d = desc.trim();
  // 屋号の記号（山形の下にサ）
  if (d.startsWith("「仝」の「工」に代えて「サ」")) return "山サ";
  const u = d.match(/U\+([0-9A-Fa-f]{4,6})/);
  if (u) return String.fromCodePoint(parseInt(u[1], 16));
  const j = d.match(/(?:第[34]水準)?([12])-(\d{1,2})-(\d{1,2})(?:$|[、）)］])/) || d.match(/(?:第[34]水準)([12])-(\d{1,2})-(\d{1,2})/);
  if (j) {
    const c = jisToUnicode([[Number(j[1]), Number(j[2]), Number(j[3])]])[0];
    if (c) return c;
  }
  const name = d.replace(/、[^、]*$/, (m) => (/\d/.test(m) ? "" : m)).replace(/^「(.*)」$/, "$1");
  if (NAMED[name]) return NAMED[name];
  // 「アキュートアクセント付きE」のように大文字・小文字が書かれていない形は、字のとおり
  const a = name.match(/^(.+付き)([A-Za-z])(小文字|大文字)?$/);
  if (a && ACCENTS[a[1]]) {
    const base = a[3] === "小文字" ? a[2].toLowerCase() : a[3] === "大文字" ? a[2].toUpperCase() : a[2];
    return (base + ACCENTS[a[1]]).normalize("NFC");
  }
  return null;
}

/** pos の開き括弧から、対応する閉じ括弧の位置を返す（（）と () を同じものとして数える） */
function closeOf(text, pos) {
  let depth = 0;
  for (let i = pos; i < text.length && i < pos + 200; i++) {
    const c = text[i];
    if (c === "(" || c === "（") depth++;
    else if (c === ")" || c === "）") {
      depth--;
      if (depth === 0) return i;
    } else if (c === "\n") return -1;
  }
  return -1;
}

export function resolveAozoraNotes(input) {
  const unknown = [];
  let text = input;

  // 1. 外字にルビ: ※（ひげ）［＃「髟／胡」、U+9B0D、133-6］ → 鬍（ひげ）／ ※しょうれい［＃「酉＋靈」、40-5］ → 醽しょうれい
  text = text.replace(/※（([ぁ-ゖァ-ヺー・]+)）［＃([^］\n]*)］/g, (m, ruby, desc) => {
    const c = charOf(desc);
    if (c == null) { unknown.push(m); return m; }
    return `${c}（${ruby}）`;
  });
  text = text.replace(/※([ぁ-ゖ]+)［＃(「[^」\n]*」[^］\n]*)］/g, (m, ruby, desc) => {
    const c = charOf(desc);
    if (c == null) { unknown.push(m); return m; }
    return `${c}${ruby}`;
  });

  // 2. ※［＃…］
  text = text.replace(/※［＃([^］\n]*)］/g, (m, desc) => {
    const c = charOf(desc);
    if (c == null) { unknown.push(m); return m; }
    return c;
  });

  // 3. ※(…) ※（…）
  let out = "";
  let i = 0;
  while (i < text.length) {
    const k = text.indexOf("※", i);
    if (k < 0) { out += text.slice(i); break; }
    out += text.slice(i, k);
    const open = text[k + 1];
    if (open === "(" || open === "（") {
      let e = closeOf(text, k + 1);
      // 字の説明の中の括弧が閉じていないと（「風＋（火／（火＋火）」など）、後ろの文の括弧まで数えてしまう。
      // そのときは、JIS の面区点か U+ のすぐ後ろの閉じ括弧で切る
      const CODE_END = /(?:[12]-\d{1,2}-\d{1,2}|U\+[0-9A-Fa-f]{4,6}(?:、\d{1,3}-\d{1,2})?)$/;
      if (!(e > 0 && (CODE_END.test(text.slice(k + 2, e)) || !/水準|U\+/.test(text.slice(k + 2, e))))) {
        const m = text.slice(k + 2, k + 202).match(/^[^\n]{1,160}?(?:[12]-\d{1,2}-\d{1,2}|U\+[0-9A-Fa-f]{4,6}(?:、\d{1,3}-\d{1,2})?)[)）]/);
        if (m) e = k + 2 + m[0].length - 1;
      }
      if (e > 0) {
        const desc = text.slice(k + 2, e);
        const c = /[、]|付き|リガチャ/.test(desc) ? charOf(desc) : null;
        if (c != null) { out += c; i = e + 1; continue; }
        if (/水準|U\+|付き|[12]-\d+-\d+/.test(desc)) unknown.push(text.slice(k, e + 1));
      }
    }
    out += "※";
    i = k + 1;
  }
  text = out;

  // 4. ※ の付かない外字の注記: ［＃「木＋于」、U+6745、10-7］
  text = text.replace(/［＃(「[^」\n]*」、(?:U\+[0-9A-Fa-f]+|第[34]水準[^］\n]*)[^］\n]*)］/g, (m, desc) => {
    const c = charOf(desc);
    if (c == null) { unknown.push(m); return m; }
    return c;
  });

  // 5. そのほかの［＃…］は外す。注記だけの行は行ごと外す
  if (text.includes("［＃")) {
    const lead = text.match(/^\n*/)[0], trail = text.match(/\n*$/)[0];
    text = text
      .split("\n")
      .map((line) => {
        if (!line.includes("［＃")) return line;
        const t = line.replace(/［＃[^］\n]*］/g, "");
        return t.trim() === "" ? "\u0000" : t;
      })
      .join("\n")
      // 注記だけの行を外したところは、前後の空行と合わせて段落の切れ目1つにする
      .replace(/\n*(?:\u0000\n*)+/g, "\n\n");
    text = lead + text.replace(/^\n+/, "").replace(/\n+$/, "") + trail;
  }

  return { text, unknown };
}
