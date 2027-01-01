#!/usr/bin/env node
/**
 * 作品ページに書き足す読みどころ（src/data/guides/<work_id>.json）を点検する。
 *
 * - JSON として読めるか、work_id がファイル名・作品データと合っているか
 * - 読みどころ・背景が空でないか
 * - 登場人物・結末・読みどころの中の「」で囲んだ引用（8字以上）が、その作品の本文にあるか
 * - あわせて読みたいの作品がサイトにあるか（自分自身を指していないか）、その理由の引用が相手の本文にあるか
 * - src/lib/data.ts の guides に載っているか（載っていないと画面に出ない）
 *
 * 使い方: node scripts/check-guides.mjs
 * 問題があれば一覧を出して終了コード 1 で終わる。
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const guideDir = path.join(root, "src/data/guides");
const workDir = path.join(root, "src/data/works");
const dataTs = fs.readFileSync(path.join(root, "src/lib/data.ts"), "utf8");

// 比べるときは、ふりがな・空白・ダッシュの違いと、引用の中の『』と「」の違いを無視する
const norm = (s) =>
  s
    .replace(/｜(?=[^｜（）\n]{1,20}（[ぁ-んァ-ヺー、・ゝゞヽヾ]+）)/g, "")
    .replace(/（[ぁ-んァ-ヶー・]{1,20}）/g, "")
    .replace(/[\s　]/g, "")
    .replace(/[―—─]/g, "―")
    .replace(/『/g, "「")
    .replace(/』/g, "」");

const workText = new Map();
function textOf(id) {
  if (workText.has(id)) return workText.get(id);
  const p = path.join(workDir, `${id}.json`);
  if (!fs.existsSync(p)) return null;
  const w = JSON.parse(fs.readFileSync(p, "utf8"));
  // 章の題も「」で引いてよい（check-answers.mjs と同じ）
  const t = norm(w.sections.map((s) => `${s.title}\n${s.original}\n${s.readable}`).join("\n"));
  workText.set(id, t);
  return t;
}

// 一番内側の「」だけを取る
const quotes = (s) => [...s.matchAll(/「([^「」]+)」/g)].map((m) => m[1]).filter((q) => norm(q).length >= 8);

const problems = [];
const files = fs.readdirSync(guideDir).filter((f) => f.endsWith(".json"));
for (const f of files) {
  const id = f.replace(/\.json$/, "");
  const where = `guides/${f}`;
  let g;
  try {
    g = JSON.parse(fs.readFileSync(path.join(guideDir, f), "utf8"));
  } catch (e) {
    problems.push(`${where}: JSON として読めない（${e.message}）`);
    continue;
  }
  if (g.work_id !== id) problems.push(`${where}: work_id が "${g.work_id}"（ファイル名と違う）`);
  // 段落の並びで書くもの。1つの文字列で書くと、ビルドの型の点検で止まる
  for (const k of ["characters", "ending", "highlights", "background", "related", "sources"]) {
    if (g[k] !== undefined && !Array.isArray(g[k])) problems.push(where + ": " + k + " が並び（[]）になっていない");
  }
  const text = textOf(id);
  if (!text) {
    problems.push(`${where}: 作品データ works/${id}.json がない`);
    continue;
  }
  if (!new RegExp(`^\\s*${id}: \\w+Guide as WorkGuide`, "m").test(dataTs)) problems.push(`${where}: src/lib/data.ts の guides に載っていない`);
  if (!g.highlights?.length) problems.push(`${where}: 読みどころが空`);
  if (!g.background?.length) problems.push(`${where}: 書かれた時代と背景が空`);

  const own = [
    ...(g.characters ?? []).flatMap((c) => [c.name, c.note]),
    ...(g.ending ?? []),
    ...(g.highlights ?? []).flatMap((h) => [h.title, h.body]),
  ];
  for (const s of own) {
    for (const q of quotes(s)) {
      if (!text.includes(norm(q))) problems.push(`${where}: 本文にない引用「${q}」`);
    }
  }

  for (const r of g.related ?? []) {
    if (r.work_id === id) problems.push(`${where}: あわせて読みたいが自分自身`);
    const t = textOf(r.work_id);
    if (!t) {
      problems.push(`${where}: あわせて読みたいの作品 ${r.work_id} がサイトにない`);
      continue;
    }
    for (const q of quotes(r.reason)) {
      if (!t.includes(norm(q))) problems.push(`${where}: ${r.work_id} の本文にない引用「${q}」`);
    }
  }
}

if (problems.length) {
  console.log(`読みどころ ${files.length}作品を点検: 問題 ${problems.length}件`);
  for (const p of problems) console.log(`  ✗ ${p}`);
  process.exit(1);
}
console.log(`読みどころ ${files.length}作品を点検: 問題なし`);
