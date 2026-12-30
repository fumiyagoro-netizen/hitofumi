#!/usr/bin/env node
/**
 * 作品JSONバリデーション
 * 新規作品追加時に必ず実行すること
 *
 * 使い方:
 *   node scripts/validate-works.mjs           # 全作品チェック
 *   node scripts/validate-works.mjs yaginouta # 指定作品のみ
 */

import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { checkPunchlineIds } from "./lib/punchline-sections.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const worksDir = join(__dirname, "../src/data/works");
const target = process.argv[2] || null;

function expectedRange(charCount, genre) {
  let min, max;
  if (charCount <= 5000) { min = 3; max = 5; }
  else if (charCount <= 20000) { min = 5; max = 8; }
  else if (charCount <= 50000) { min = 8; max = 12; }
  else if (charCount <= 100000) { min = 10; max = 15; }
  else { min = 12; max = 16; }
  if (genre === "詩・短歌・俳句" || genre === "エッセイ") max += 2;
  return [min, max];
}

// 作家マスターデータを読み込み
const authorsPath = join(__dirname, "../src/data/authors.json");
const authorsData = JSON.parse(readFileSync(authorsPath, "utf-8"));

let hasError = false;

for (const fname of readdirSync(worksDir).filter((f) => f.endsWith(".json"))) {
  const w = JSON.parse(readFileSync(join(worksDir, fname), "utf-8"));
  if (target && w.work_id !== target) continue;

  const issues = [];

  // 1. セクション全文カバー率（最重要）
  const totalOrig = w.sections.reduce((s, sec) => s + (sec.original?.length || 0), 0);
  const totalRead = w.sections.reduce((s, sec) => s + (sec.readable?.length || 0), 0);
  const ratio = totalOrig / w.char_count;
  if (ratio < 0.8) {
    issues.push(`❌ セクション全文不足: ${(ratio * 100).toFixed(1)}% (${totalOrig}字/${w.char_count}字)`);
  }
  if (totalRead < totalOrig * 0.5) {
    issues.push(`❌ readable不足: ${totalRead}字 (original: ${totalOrig}字)`);
  }

  // 2. パンチライン数
  const [mn, mx] = expectedRange(w.char_count, w.genre);
  if (w.punchlines.length < mn || w.punchlines.length > mx) {
    issues.push(`⚠️  パンチライン数=${w.punchlines.length} (目安: ${mn}〜${mx})`);
  }

  // 3. 必須フィールド
  const plFields = ["id", "text", "emotion", "situation", "impact_type", "position", "context_hint", "explanation", "hook", "gradient"];
  for (const p of w.punchlines) {
    for (const f of plFields) {
      if (!(f in p)) issues.push(`❌ Punchline ${p.id || "?"} missing: ${f}`);
    }
    // 型（src/types/content.ts）で決めた言葉のほかは、おすすめの計算で数えられない
    if (!["共感", "驚き", "問い"].includes(p.impact_type)) issues.push(`❌ ${p.id} の impact_type「${p.impact_type}」は使えない（共感・驚き・問い）`);
    const length = Array.from((p.text ?? "").replace(/\s/g, "")).length;
    if (length < 10 || length > 60) issues.push(`⚠️  ${p.id} が${length}字（目安: 10〜60）`);
  }
  const secFields = ["section_id", "title", "original", "readable", "punchline_ids"];
  for (const s of w.sections) {
    for (const f of secFields) {
      if (!(f in s)) issues.push(`❌ Section ${s.section_id || "?"} missing: ${f}`);
    }
  }

  // 3b. セクションのパンチライン一覧（リーダーが本文中のセクションへ移動するのに使う）
  const pids = checkPunchlineIds(w);
  if (pids.stale.length) issues.push(`❌ セクションの punchline_ids に存在しないID: ${pids.stale.join(", ")}（node scripts/sync-punchline-ids.mjs で直す）`);
  if (pids.missing.length) issues.push(`❌ どのセクションの punchline_ids にも無いID: ${pids.missing.join(", ")}（node scripts/sync-punchline-ids.mjs で直す）`);
  if (pids.duplicated.length) issues.push(`❌ punchline_ids に重複: ${pids.duplicated.join(", ")}`);

  // 4. 作家情報チェック
  if (!authorsData[w.author]) {
    issues.push(`⚠️  作家「${w.author}」が authors.json に未登録（作家ページに紹介文・画像が表示されません）`);
  } else {
    const info = authorsData[w.author];
    if (!info.name_kana) issues.push(`⚠️  作家「${w.author}」の name_kana が未設定`);
    if (!info.description) issues.push(`⚠️  作家「${w.author}」の description が未設定`);
  }

  // 5. Position分布
  const positions = w.punchlines.map((p) => p.position);
  if (positions.filter((p) => p === "冒頭").length > 1) issues.push(`❌ 冒頭が複数`);
  if (positions.filter((p) => p === "ラスト").length > 1) issues.push(`❌ ラストが複数`);

  if (issues.length > 0) {
    console.log(`\n📖 ${w.title}（${w.work_id}）— カバー率: ${(ratio * 100).toFixed(1)}%`);
    for (const i of issues) console.log(`  ${i}`);
    if (issues.some((i) => i.startsWith("❌"))) hasError = true;
  }
}

console.log(hasError ? "\n🚨 エラーあり" : "\n✅ チェック完了");
if (hasError) process.exit(1);
