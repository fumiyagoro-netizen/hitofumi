/**
 * 一文と、それに添える原文（src/data/sentence-originals.json）の検査。
 * - 一文が「読みやすく」（readable）に出てくるか（ルビ・句読点・かぎ・空白の違いは見ない）
 * - 原文が、もとの本文（original）にそのままの字で出てくるか（ルビ・空白・かぎは除いて比べる。終わりの「……」は切った印）
 * - 一文の id があるか。一文と同じ言い回しの、いらない原文が付いていないか
 * - もとの本文にそのままの言い回しでは出てこない一文（読みやすく直した一文）に、原文が付いているか
 *
 * 使い方: node scripts/check-sentence-originals.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const WORKS = path.join(ROOT, "src/data/works");
const originals = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/sentence-originals.json"), "utf8"));

// ルビの決まりは src/lib/ruby.tsx と同じ
const KANJI = "\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF";
const READING = "ぁ-んァ-ヺー、・ゝゞヽヾ";
const RUBY = new RegExp(`｜([^｜（）\\n]{1,20})（[${READING}]+）|([${KANJI}]{1,15})（[${READING}]+）`, "g");
const strip = (text) => text.replace(RUBY, (_, marked, plain) => marked ?? plain);
const letters = (text) => text.replace(/[\s　「」『』（）]/g, "");
/** 言い回しだけを比べるための字（句読点・かぎ・空白と、｛１３｝のような注の番号を除く） */
const wording = (text) => strip(text).replace(/｛[０-９]+｝/g, "").replace(/[\s、。，．・！？!?…―—「」『』]/g, "");

const problems = [];
const missing = [];
const known = new Set();

for (const file of fs.readdirSync(WORKS).filter((f) => f.endsWith(".json"))) {
  const work = JSON.parse(fs.readFileSync(path.join(WORKS, file), "utf8"));
  if (!work.sections) continue;
  const raw = work.sections.map((s) => s.original).join("\n");
  const source = letters(strip(raw));
  const words = wording(raw);
  const readable = wording(work.sections.map((s) => s.readable).join("\n"));
  for (const { id, text } of work.punchlines) {
    known.add(id);
    if (!readable.includes(wording(text))) problems.push(`${id}: 一文が「読みやすく」にない「${text}」`);
    const original = originals[id];
    if (original == null) {
      if (!words.includes(wording(text))) missing.push(id);
      continue;
    }
    if (wording(original) === wording(text)) problems.push(`${id}: 一文と同じ言い回しの原文が付いている`);
    if (!source.includes(letters(original.replace(/……$/, "")))) problems.push(`${id}: もとの本文にない「${original}」`);
    if (original.length > 170) problems.push(`${id}: 長すぎる（${original.length}字）`);
    if (/｜|（[ぁ-んァ-ヺー]+）/.test(original)) problems.push(`${id}: ルビが残っている「${original}」`);
  }
}
for (const id of Object.keys(originals)) if (!known.has(id)) problems.push(`${id}: その id の一文がない`);

for (const p of problems) console.log(p);
if (missing.length) console.log(`原文を載せていない一文: ${missing.join(" ")}`);
console.log(`一文の原文: ${Object.keys(originals).length}件 問題 ${problems.length} 載せていない ${missing.length}`);
process.exit(problems.length || missing.length ? 1 : 0);
