#!/usr/bin/env node
/**
 * 全作品の sections[].punchline_ids を本文から作り直す（API は使わない）。
 * パンチラインを追加・差し替え・削除したあとに実行する。
 *
 * 使い方:
 *   node scripts/sync-punchline-ids.mjs            # 全作品を書き換える
 *   node scripts/sync-punchline-ids.mjs kokoro     # 指定作品のみ
 *   node scripts/sync-punchline-ids.mjs --dry-run  # 書き換えずに件数だけ表示
 */

import { readFileSync, writeFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { mustBeWorks } from "./lib/args.mjs";
import { syncPunchlineIds, checkPunchlineIds } from "./lib/punchline-sections.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const worksDir = join(__dirname, "../src/data/works");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const only = mustBeWorks(args.filter((a) => !a.startsWith("--")));

let changedWorks = 0;
let moved = 0;
let fixedBefore = { stale: 0, missing: 0 };
const allKept = [];
const allUnlocated = [];
const allPartial = [];
const allFromOriginal = [];
for (const fname of readdirSync(worksDir).filter((f) => f.endsWith(".json") && !f.startsWith("tmp_")).sort()) {
  const file = join(worksDir, fname);
  const raw = readFileSync(file, "utf-8");
  const work = JSON.parse(raw);
  if (only.length && !only.includes(work.work_id)) continue;
  const before = checkPunchlineIds(work);
  fixedBefore.stale += before.stale.length;
  fixedBefore.missing += before.missing.length;
  const owner = (w) => new Map(w.sections.flatMap((s) => (s.punchline_ids || []).map((id) => [id, s.section_id])));
  const ownerBefore = owner(work);
  const { changed, unlocated, kept, partial, fromOriginal } = syncPunchlineIds(work);
  allKept.push(...kept);
  allUnlocated.push(...unlocated);
  allPartial.push(...partial);
  allFromOriginal.push(...fromOriginal);
  if (!changed) continue;
  changedWorks++;
  const ownerAfter = owner(work);
  const movedHere = work.punchlines.filter((p) => ownerBefore.has(p.id) && ownerBefore.get(p.id) !== ownerAfter.get(p.id));
  moved += movedHere.length;
  for (const p of movedHere) console.log(`  ${p.id}: セクション ${ownerBefore.get(p.id)} → ${ownerAfter.get(p.id)}`);
  if (!dryRun) writeFileSync(file, JSON.stringify(work, null, 2) + (raw.endsWith("\n") ? "\n" : ""));
}

console.log(`${dryRun ? "[dry-run] " : ""}書き換えた作品: ${changedWorks}（別のセクションへ移した一文 ${moved} 件）`);
console.log(`直す前のずれ: 一覧に残っていた古いID ${fixedBefore.stale} 件 / 一覧に無かったID ${fixedBefore.missing} 件`);
if (allFromOriginal.length) console.log(`readable に無く original で見つかった: ${allFromOriginal.length} 件 (${allFromOriginal.join(", ")})`);
if (allPartial.length) console.log(`文の頭か終わりの12字でしか見つからなかった: ${allPartial.length} 件 (${allPartial.join(", ")})`);
if (allKept.length) console.log(`本文で見つからず元の所属を引き継いだ: ${allKept.length} 件 (${allKept.join(", ")})`);
if (allUnlocated.length) {
  console.log(`❌ どのセクションにも入れられなかった: ${allUnlocated.length} 件 (${allUnlocated.join(", ")})`);
  process.exit(1);
}
