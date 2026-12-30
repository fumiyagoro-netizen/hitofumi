#!/usr/bin/env node
/**
 * 本文から言葉を探す。読みがなのかっこと｜を外した形で探すので、「あるのに出てこない」ことがない。
 *
 * 使い方: node scripts/find-text.mjs <work_id> <言葉>…   （空白をふくむ言葉は " で囲む）
 *
 * 「読みやすく」と原文の両方を探し、章の番号と名、何行目か、章のどのあたり（%）か、前後の文を出す。
 * 1つの言葉で出すのは、それぞれ 30 か所まで（数は全部を数える）。データは変えない。
 */
import fs from "node:fs";
import path from "node:path";
import { dropRubyMarks } from "./lib/ruby-marks.mjs";

const [id, ...words] = process.argv.slice(2);
const file = path.resolve(import.meta.dirname, `../src/data/works/${id}.json`);
if (!id || !words.length || !fs.existsSync(file)) {
  console.log(id && !fs.existsSync(file) ? `作品がない: ${id}` : "使い方: node scripts/find-text.mjs <work_id> <言葉>…");
  process.exit(1);
}

const LIMIT = 30;
const AROUND = 40;
const plain = (s) => dropRubyMarks(s).replace(/（[ぁ-んァ-ヶー・、ゝゞヽヾ]{1,20}）/g, "");
const { sections } = JSON.parse(fs.readFileSync(file, "utf8"));
const bodies = [
  ["読みやすく", sections.map((s) => plain(s.readable).split("\n"))],
  ["原文", sections.map((s) => plain(s.original).split("\n"))],
];

for (const word of words) {
  const want = plain(word);
  for (const [label, chapters] of bodies) {
    const found = [];
    chapters.forEach((lines, c) => {
      const all = lines.reduce((n, l) => n + l.length, 0) || 1;
      let before = 0;
      lines.forEach((line, l) => {
        for (let at = line.indexOf(want); at >= 0; at = line.indexOf(want, at + want.length)) {
          const around = line.slice(Math.max(0, at - AROUND), at + want.length + AROUND).trim();
          found.push(`  ${c + 1}章「${sections[c].title}」${l + 1}行（${Math.round(((before + at) / all) * 100)}%） …${around}…`);
        }
        before += line.length;
      });
    });
    console.log(`【${word}】${label} ${found.length}か所`);
    if (found.length) console.log(found.slice(0, LIMIT).join("\n"));
    if (found.length > LIMIT) console.log(`  （ほか ${found.length - LIMIT} か所）`);
  }
}
