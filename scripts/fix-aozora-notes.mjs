#!/usr/bin/env node
/**
 * 作品データに残っている青空文庫の注記を片付ける（API なし）。
 * 外字の注記は文字に置き換え、改ページ・字下げ・底本との違いなどの注記は外す（scripts/lib/aozora-notes.mjs）。
 * 対象: 各セクションの original・readable・題。
 *
 *   node scripts/fix-aozora-notes.mjs            # 試し（何をどう変えるかを表示するだけ）
 *   node scripts/fix-aozora-notes.mjs --apply    # 書き換える
 *   node scripts/fix-aozora-notes.mjs --only iki,jikei
 */
import { readFileSync, writeFileSync, readdirSync } from "fs";
import { resolveAozoraNotes } from "./lib/aozora-notes.mjs";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const onlyIdx = args.indexOf("--only");
const ONLY = onlyIdx >= 0 ? new Set(args[onlyIdx + 1].split(",")) : null;
const DIR = new URL("../src/data/works/", import.meta.url).pathname;

const unknownAll = new Map();
const samples = new Map();
let changedWorks = 0;
for (const f of readdirSync(DIR).filter((f) => f.endsWith(".json") && !f.startsWith("tmp_")).sort()) {
  const id = f.replace(/\.json$/, "");
  if (ONLY && !ONLY.has(id)) continue;
  const raw = readFileSync(DIR + f, "utf8");
  const w = JSON.parse(raw);
  if (!w.sections) continue;
  const counts = {};
  for (const s of w.sections) {
    for (const k of ["original", "readable", "title"]) {
      if (typeof s[k] !== "string" || !/※|［＃/.test(s[k])) continue;
      const { text, unknown } = resolveAozoraNotes(s[k]);
      for (const u of unknown) unknownAll.set(`${id}: ${u}`, (unknownAll.get(`${id}: ${u}`) || 0) + 1);
      if (text !== s[k]) {
        counts[k] = (counts[k] || 0) + 1;
        // 変わったところの見本（作品ごと・欄ごとに最初の1つ）
        const key = `${id}.${k}`;
        if (!samples.has(key)) {
          let a = 0;
          while (a < text.length && text[a] === s[k][a]) a++;
          samples.set(key, `${JSON.stringify(s[k].slice(Math.max(0, a - 8), a + 40))} → ${JSON.stringify(text.slice(Math.max(0, a - 8), a + 12))}`);
        }
        s[k] = text;
      }
    }
  }
  if (Object.keys(counts).length) {
    changedWorks++;
    console.log(`${id}: セクション ${Object.entries(counts).map(([k, n]) => `${k} ${n}`).join("、")}`);
    for (const k of ["original", "readable", "title"]) if (samples.has(`${id}.${k}`)) console.log(`    ${k}: ${samples.get(`${id}.${k}`)}`);
    if (APPLY) writeFileSync(DIR + f, JSON.stringify(w, null, 2) + (raw.endsWith("\n") ? "\n" : ""));
  }
}
console.log(`\n${APPLY ? "書き換えた" : "書き換える"}作品: ${changedWorks}`);
if (unknownAll.size) {
  console.log(`文字が決められず残した注記: ${unknownAll.size} 種類`);
  for (const [k, n] of unknownAll) console.log(`  ${n} ${k}`);
}
