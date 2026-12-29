/**
 * 書きだしの一文（src/data/openings.json）が、いまの本文どおりかを確かめる。
 * 本文の最初の文を直したときに、書きだしだけが古いまま残るのを防ぐ。
 *
 * 使い方: node scripts/check-openings.mjs
 *
 * 見るもの:
 * - text が「読みやすく」の本文に、original が「原文」の本文にあるか（ふりがな・説明のかっこ・改行・空きは無視する）
 * - かっこの開きと閉じが合っているか、かっこ書きや改行が混じっていないか
 * - 本文のない作品の書きだしが残っていないか
 * openings.json にない作品は、本文の頭から機械で取るので、知らせるだけにする。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const worksDir = path.join(root, "src/data/works");
const openings = JSON.parse(fs.readFileSync(path.join(root, "src/data/openings.json"), "utf8"));
const dataTs = fs.readFileSync(path.join(root, "src/lib/data.ts"), "utf8");

/** ふりがな・注記・説明のかっこ・空きを外す */
const bare = (t) => t.replace(/《[^》]*》|［＃[^］]*］|（[^（）]*）|[｜|\s　]/g, "");

function balanced(t) {
  let depth = 0;
  for (const c of t) {
    if ("「『（".includes(c)) depth++;
    if ("」』）".includes(c)) depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}

const problems = [];
const missing = [];
const seen = new Set();
for (const file of fs.readdirSync(worksDir).filter((f) => f.endsWith(".json"))) {
  if (!dataTs.includes(`works/${file}`)) continue;
  const work = JSON.parse(fs.readFileSync(path.join(worksDir, file), "utf8"));
  const o = openings[work.work_id];
  if (!o) {
    missing.push(work.work_id);
    continue;
  }
  seen.add(work.work_id);
  for (const [key, name] of [["text", "readable"], ["original", "original"]]) {
    const needle = bare(o[key].replace(/……$/, ""));
    if (!needle || !work.sections.some((s) => bare(s[name] ?? "").includes(needle))) {
      problems.push(`${work.work_id} ${name === "readable" ? "読みやすく" : "原文"}にない: ${o[key].slice(0, 50)}`);
    }
    if (!balanced(o[key])) problems.push(`${work.work_id} かっこが閉じていない: ${o[key].slice(0, 50)}`);
    if (/[\n（）｜《》#]/.test(o[key])) problems.push(`${work.work_id} かっこ書きや改行が混じる: ${o[key].slice(0, 50)}`);
  }
}
for (const id of Object.keys(openings)) if (!seen.has(id)) problems.push(`${id} 作品がない`);

for (const p of problems) console.log(`✗ ${p}`);
if (missing.length > 0) console.log(`手で選んだ書きだしのない作品: ${missing.join(" ")}`);
console.log(`書きだし: ${seen.size}作品 問題 ${problems.length}`);
process.exit(problems.length > 0 ? 1 : 0);
