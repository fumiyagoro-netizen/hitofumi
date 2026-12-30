#!/usr/bin/env node
/**
 * ルビが違う字にかかっていそうなところを、全作品の readable と original から挙げる。
 *
 * 読む画面（src/lib/ruby.tsx）は「漢字（かな）」の、かっこの直前に続く漢字 1〜15 字を親字にする。
 * 親字の前に「｜」があれば、｜からかっこまでを親字にする（青空文庫の ｜親字《よみ》 と同じ）。
 * そのため、印のないルビでは次のことが起きる:
 *   - few-kana   : 前の漢字まで親字に入る（「陸中上閉伊（かみへい）」で 5 字の上に「かみへい」）。読みのかなが親字の漢字より少ない
 *   - after-kana : ヶ・々・かなで漢字が切れ、後ろの漢字だけが親字になる（「釣り鐘（つりがね）」で「鐘」の上に「つりがね」）。
 *                  親字の前のかなが読みの頭か途中に入っていて、その読みが親字の読みとしてほかに出てこない（swallowsBefore）
 *   - no-base    : 々・ヶ・〆・〇の直後の「（かな）」はルビにならず、かっこごと本文に出る（「麗々（れいれい）」）
 * ここに挙がるのは疑わしいもので、すべてが誤りではない。見て正しいと決めたものは
 * scripts/data/ruby-ok.json に書いておくと、次からは挙げない（ok として数だけ出す）。
 *
 * 使い方:
 *   node scripts/check-ruby.mjs              # 件数のまとめと、readable の全件
 *   node scripts/check-ruby.mjs --original   # original の全件も出す
 *   node scripts/check-ruby.mjs bokutou_kitan # 指定作品だけ（readable・original とも）
 *   node scripts/check-ruby.mjs --json out.json
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { mustBeWorks } from "./lib/args.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const worksDir = join(__dirname, "../src/data/works");
const okPath = join(__dirname, "data/ruby-ok.json");

const args = process.argv.slice(2);
const showOriginal = args.includes("--original");
const jsonIdx = args.indexOf("--json");
const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : null;
const target = args.find((a, i) => !a.startsWith("--") && !(jsonIdx >= 0 && i === jsonIdx + 1)) || null;
if (target) mustBeWorks([target]);

// src/lib/ruby.tsx と同じ決まり（印つき・印なし）
const KANJI = "一-鿿㐀-䶿豈-﫿";
const READING = "ぁ-んァ-ヺー、・ゝゞヽヾ";
const RUBY_RE = new RegExp(`｜([^｜（）\\n]{1,20})（([${READING}]+)）|([${KANJI}]{1,15})（([${READING}]+)）`, "g");
const KANJI_RE = new RegExp(`[${KANJI}]`, "g");
const KANJI_TEST = new RegExp(`[${KANJI}]`);
const BARE_RE = new RegExp(`([々ヶ〆〇])（([${READING}]+)）`, "g");

/** 行の中のルビ（印のあるものは marked） */
function groups(line) {
  const out = [];
  for (const m of line.matchAll(RUBY_RE)) {
    const marked = m[1] != null;
    const base = marked ? m[1] : m[3];
    const reading = marked ? m[2] : m[4];
    const baseStart = m.index + (marked ? 1 : 0);
    out.push({ start: m.index, baseStart, baseEnd: baseStart + base.length, end: m.index + m[0].length, base, reading, marked });
  }
  return out;
}

const kanaCount = (s) => s.replace(/[、・]/g, "").length;
const kanjiCount = (s) => (s.match(KANJI_RE) || []).length;
/** かたかなをひらがなに（ヶ は が・か・け のどれにもなるので別に見る） */
const hira = (c) => (c >= "ァ" && c <= "ヶ" ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c);

const KANA_CH = /[ぁ-んァ-ヶヶ]/;
const sameKana = (a, b) => a === b || ((a === "ヶ" || a === "ケ" || a === "ゖ") && /[がかけこ]/.test(b));
/** 読み r の i 字目から、かなの並び run がそのまま続くか（ヶ は が・か・け・こ のどれでもよい） */
function kanaAt(r, i, run) {
  for (let k = 0; k < run.length; k++) if (!sameKana(hira(run[k]), r[i + k])) return false;
  return true;
}

/**
 * 本文にある「親字 → 読み」（ひらがなにそろえる）。親字がはっきりしているルビだけから集める:
 * ｜つきのもの（青空文庫で確かめた親字）と、前の字がかな・々・ヶでないもの（親字の前で切れているので、前の字を呑んでいない）
 */
const known = new Map();
const toHira = (s) => [...s].map(hira).join("");
function isKnown(base, reading) {
  return known.get(base)?.has(toHira(reading)) ?? false;
}
/** 漢字の並びの読みとして、r の i 字目から j 字目までがありうるか（並び全体か、1 字ずつの読みのつなぎ） */
function knownSpan(kanji, r) {
  if (known.get(kanji)?.has(r)) return true;
  if (kanji.length === 0) return r.length === 0;
  const first = known.get(kanji[0]);
  if (!first) return false;
  for (const x of first) if (r.startsWith(x) && knownSpan(kanji.slice(1), r.slice(x.length))) return true;
  return false;
}

/**
 * 親字の前のかな（・ヶ・々）まで読みに入っていそうか。読みが親字の読みとして本文のほかのところにあれば挙げない。
 * - 親字の前のかなの並びで読みが始まる: 「みかん箱（みかんばこ）」「お妻（おつま）」。
 *   かな 1 字だけのときは、残りの読みが親字の読みとして本文にあるものだけ
 * - 漢字・かな・親字の形で、前の漢字の読み（本文にあるもの）のあとにそのかなが続く:
 *   「釣り鐘（つりがね）」「死に際（しにぎわ）」「戸山ヶ原（とやまがはら）」
 * - 々 のあと: 読みが親字の漢字の 2 倍より長い: 「代々木（よよぎ）」
 */
function swallowsBefore(line, start, base, reading, n) {
  const r = toHira(reading);
  if (isKnown(base, reading)) return false;
  if (line[start - 1] === "々") return r.length > 2 * n;
  let a = start;
  while (a > 0 && KANA_CH.test(line[a - 1])) a--;
  const run = line.slice(a, start);
  if (!run) return false;
  // かなの並びで読みが始まる
  for (let len = Math.min(run.length, r.length - n); len >= 1; len--) {
    if (!kanaAt(r, 0, run.slice(-len))) continue;
    if (len >= 2 || known.get(base)?.has(r.slice(len))) return true;
  }
  // 漢字・かな・親字: 前の漢字の読みのあとに、そのかなが続く
  let k = a;
  while (k > 0 && KANJI_TEST.test(line[k - 1])) k--;
  const kanji = line.slice(k, a);
  if (!kanji || run.length > 3) return false;
  for (let i = 1; i <= r.length - run.length - n; i++) {
    if (kanaAt(r, i, run) && knownSpan(kanji.slice(-4), r.slice(0, i))) return true;
    if (kanaAt(r, i, run) && kanji.length > 1 && knownSpan(kanji.slice(-1), r.slice(0, i))) return true;
  }
  return false;
}

const okList = existsSync(okPath) ? JSON.parse(readFileSync(okPath, "utf-8")) : [];
const okKey = (o) => `${o.work}|${o.field}|${o.base}|${o.reading}|${o.kind}`;
const okSet = new Set(okList.map(okKey));

const allWorks = readdirSync(worksDir)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(worksDir, f), "utf-8")))
  .filter((w) => w.sections);
for (const w of allWorks) {
  for (const sec of w.sections) {
    for (const text of [sec.readable, sec.original]) {
      if (!text) continue;
      for (const line of text.split("\n")) {
        for (const g of groups(line)) {
          if (!g.marked && /[ぁ-んァ-ヶ々〆]/.test(line[g.start - 1] || "")) continue;
          if (!known.has(g.base)) known.set(g.base, new Set());
          known.get(g.base).add(toHira(g.reading));
        }
      }
    }
  }
}

const found = [];
for (const w of allWorks) {
  if (target && w.work_id !== target) continue;
  for (const field of ["readable", "original"]) {
    w.sections.forEach((sec, si) => {
      const text = sec[field];
      if (!text) return;
      text.split("\n").forEach((line, li) => {
        const push = (kind, start, end, base, reading, note) => {
          const item = {
            work: w.work_id, field, si, li, kind, base, reading, note,
            context: line.slice(Math.max(0, start - 12), Math.min(line.length, end + 6)),
          };
          item.ok = okSet.has(okKey(item));
          found.push(item);
        };
        for (const g of groups(line)) {
          if (g.marked) continue;
          const n = kanjiCount(g.base);
          const k = kanaCount(g.reading);
          if (k < n) push("few-kana", g.start, g.end, g.base, g.reading, `漢字${n}字・かな${k}字`);
          const prev = line[g.start - 1];
          if (prev && /[ぁ-んァ-ヶ々〆]/.test(prev) && k > n && swallowsBefore(line, g.start, g.base, g.reading, n)) {
            push("after-kana", g.start - 1, g.end, g.base, g.reading, `直前「${prev}」・漢字${n}字・かな${k}字`);
          }
        }
        for (const m of line.matchAll(BARE_RE)) {
          // 印つきルビの親字の終わりなら、もう直っている
          if (line.lastIndexOf("｜", m.index) >= 0 && groups(line).some((g) => g.marked && g.baseEnd === m.index + 1)) continue;
          push("no-base", m.index, m.index + m[0].length, m[1], m[2], `「${m[1]}」の後ろのかっこがそのまま出る`);
        }
      });
    });
  }
}

const kinds = ["few-kana", "after-kana", "no-base"];
const fields = ["readable", "original"];
console.log("ルビの疑わしいところ（ok は scripts/data/ruby-ok.json で見て正しいとしたもの）");
for (const f of fields) {
  const row = kinds.map((k) => {
    const all = found.filter((x) => x.field === f && x.kind === k);
    const ok = all.filter((x) => x.ok).length;
    return `${k} ${all.length - ok}${ok ? `（ok ${ok}）` : ""}`;
  });
  console.log(`  ${f.padEnd(8)}: ${row.join(" / ")}`);
}
const byWork = new Map();
for (const x of found.filter((x) => !x.ok && x.field === "readable")) byWork.set(x.work, (byWork.get(x.work) || 0) + 1);
if (byWork.size) {
  console.log("\nreadable で残っている作品: " + [...byWork].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join("、"));
}

const show = found.filter((x) => !x.ok && (x.field === "readable" || showOriginal || target));
if (show.length) console.log("");
for (const x of show) {
  console.log(`${x.work}\t${x.field}\t§${x.si} 行${x.li}\t${x.kind}\t${x.base}（${x.reading}）\t${x.note}\t…${x.context}…`);
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(found, null, 1));
// 疑わしいルビが残っていれば、終わりの番号を 1 にする（正しいと確かめたものは ruby-ok.json に入れる）
if (show.length) process.exitCode = 1;
