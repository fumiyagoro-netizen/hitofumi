#!/usr/bin/env node
/**
 * 作品ページの答え・疑問・最後の一文・一文の下の説明（src/data/answers.json）を点検する。
 *
 * - 作品がサイトにあるか。ひとことの答え（brief）と疑問が、決めた長さと形か
 * - 答え・説明の中の「」で囲んだ引用（8字以上）が、その作品の本文にあるか
 * - 最後の一文（last）が、最後の章（作者の序は除く）の「読みやすく」に、添えた原文が、もとの本文にあるか
 *   （本文に添えた20字までのかっこ書き＝言葉の説明やト書きは、抜いて引いてよい）
 * - notes と inEnding の id の一文が、いまもあるか。inEnding を持つ作品に「結末まで」の欄があるか
 *
 * 使い方: node scripts/check-answers.mjs [work_id …]
 * 問題があれば一覧を出して終了コード 1 で終わる。答えのまだない作品は、知らせるだけ。
 */
import fs from "node:fs";
import path from "node:path";
import { mustBeWorks } from "./lib/args.mjs";
import { dropRubyMarks } from "./lib/ruby-marks.mjs";

const root = path.resolve(import.meta.dirname, "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const answers = read("src/data/answers.json");
const only = mustBeWorks(process.argv.slice(2));

// 比べるときは、ふりがな・空白・ダッシュの違いと、引用の中の『』と「」の違いを無視する（check-guides.mjs と同じ）
const norm = (s) =>
  dropRubyMarks(s)
    .replace(/（[ぁ-んァ-ヶー・、ゝゞヽヾ]{1,20}）/g, "")
    .replace(/[\s　]/g, "")
    .replace(/[―—─]/g, "―")
    .replace(/『/g, "「")
    .replace(/』/g, "」");
// 最後の一文は、本文に添えた短いかっこ書き（言葉の説明・ト書き）を抜いて引いてよい
const plain = (s) => norm(s).replace(/（[^（）]{1,20}）/g, "");
const quotes = (s) => [...s.matchAll(/「([^「」]+)」/g)].map((m) => m[1]).filter((q) => norm(q).length >= 8);
// 字数は、ふりがなを数えない
const len = (s) => Array.from(dropRubyMarks(s).replace(/（[ぁ-んァ-ヶー・]{1,20}）/g, "")).length;

const problems = [];
const ids = Object.keys(answers).filter((id) => !only.length || only.includes(id));
for (const id of ids) {
  const say = (m) => problems.push(`${id}: ${m}`);
  if (!fs.existsSync(path.join(root, `src/data/works/${id}.json`))) {
    say("作品がない");
    continue;
  }
  const a = answers[id];
  const w = read(`src/data/works/${id}.json`);
  const g = fs.existsSync(path.join(root, `src/data/guides/${id}.json`)) ? read(`src/data/guides/${id}.json`) : {};
  const body = norm(w.sections.map((s) => `${s.title}\n${s.readable}\n${s.original}`).join("\n"));
  const text = (where, s, min, max) => {
    if (typeof s !== "string" || !s.trim()) return say(`${where} が空`);
    const n = len(s);
    if (n < min || n > max) say(`${where} が${n}字（${min}〜${max}字に）`);
    if (!/[。？！」』）…]$/.test(s)) say(`${where} の終わりに句点がない`);
    for (const q of quotes(s)) if (!body.includes(norm(q))) say(`${where} の引用が本文にない「${q}」`);
  };

  text("brief", a.brief, 30, 80);
  if (!Array.isArray(a.questions) || a.questions.length > 3) say("questions は3つまでの並び");
  (a.questions ?? []).forEach(({ q, a: answer }, i) => {
    if (!/？$/.test(q) || len(q) > 45) say(`疑問${i + 1} は45字までで「？」で終える`);
    text(`疑問${i + 1} の答え`, answer, 50, 200);
  });
  if (a.last) {
    // 本編のあとに作者の序を載せた作品は、序の前の章で見る
    const end = w.sections.filter((s) => !/序$/.test(s.title)).at(-1) ?? w.sections.at(-1);
    if (!norm(end.readable).includes(norm(a.last.text)) && !plain(end.readable).includes(plain(a.last.text))) say("last が、最後の章の「読みやすく」にない");
    if (a.last.original && !norm(end.original).includes(norm(a.last.original)) && !plain(end.original).includes(plain(a.last.original))) say("last の original が、最後の章のもとの本文にない");
  }
  const has = new Set(w.punchlines.map((p) => p.id));
  for (const [k, v] of Object.entries(a.notes ?? {})) {
    if (!has.has(k)) say(`notes の一文がない ${k}`);
    text(`notes ${k}`, v, 25, 110);
  }
  for (const k of a.inEnding ?? []) if (!has.has(k)) say(`inEnding の一文がない ${k}`);
  if (a.inEnding?.length && !g.ending?.length) say("inEnding があるのに、読みどころ（guides）に「結末まで」の欄がない");
}

const works = fs.readdirSync(path.join(root, "src/data/works")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const none = works.filter((id) => !answers[id]);
if (!only.length && none.length) console.log(`答えのまだない作品 ${none.length}: ${none.join("、")}`);
if (problems.length) {
  console.log(problems.map((p) => `✗ ${p}`).join("\n"));
  console.log(`答え ${ids.length}作品を点検: 問題 ${problems.length}件`);
  process.exit(1);
}
console.log(`答え ${ids.length}作品を点検: 問題なし`);
