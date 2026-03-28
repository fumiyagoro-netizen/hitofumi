#!/usr/bin/env node
/**
 * 青空文庫ランキング上位作品を一括追加するバッチスクリプト。
 * 既存作品をスキップし、未追加の作品のみ処理する。
 *
 * 使い方:
 *   ANTHROPIC_API_KEY=sk-... node scripts/batch-add-works.mjs
 */

import { execSync } from "child_process";
import { existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKS_DIR = join(__dirname, "../src/data/works");

// 追加対象の25作品（2022年ランキング上位35位から既存8作品を除外）
const WORKS = [
  { id: "kokoro",       url: "https://www.aozora.gr.jp/cards/000148/card773.html" },
  { id: "wagahai",      url: "https://www.aozora.gr.jp/cards/000148/card789.html" },
  { id: "dogra",        url: "https://www.aozora.gr.jp/cards/000096/card2093.html" },
  { id: "botchan",      url: "https://www.aozora.gr.jp/cards/000148/card752.html" },
  { id: "kumonoito",    url: "https://www.aozora.gr.jp/cards/000879/card92.html" },
  { id: "ningenisu",    url: "https://www.aozora.gr.jp/cards/001779/card56648.html" },
  { id: "amenimo",      url: "https://www.aozora.gr.jp/cards/000081/card45630.html" },
  { id: "chumon",       url: "https://www.aozora.gr.jp/cards/000081/card43754.html" },
  { id: "kaijin",       url: "https://www.aozora.gr.jp/cards/001779/card57228.html" },
  { id: "yumejuya",     url: "https://www.aozora.gr.jp/cards/000148/card799.html" },
  { id: "kanikosen",    url: "https://www.aozora.gr.jp/cards/000156/card1465.html" },
  { id: "henshin",      url: "https://www.aozora.gr.jp/cards/001235/card49866.html" },
  { id: "dzaka",        url: "https://www.aozora.gr.jp/cards/001779/card56650.html" },
  { id: "tsumitobatsu", url: "https://www.aozora.gr.jp/cards/000363/card56656.html" },
  { id: "sanshiro",     url: "https://www.aozora.gr.jp/cards/000148/card794.html" },
  { id: "genji",        url: "https://www.aozora.gr.jp/cards/000052/card5016.html" },
  { id: "kusamakura",   url: "https://www.aozora.gr.jp/cards/000148/card776.html" },
  { id: "chijin",       url: "https://www.aozora.gr.jp/cards/001383/card58093.html" },
  { id: "tono",         url: "https://www.aozora.gr.jp/cards/001566/card52504.html" },
  { id: "hana",         url: "https://www.aozora.gr.jp/cards/000879/card42.html" },
  { id: "gakumon",      url: "https://www.aozora.gr.jp/cards/000296/card47061.html" },
  { id: "daraku",       url: "https://www.aozora.gr.jp/cards/001095/card42620.html" },
  { id: "maihime",      url: "https://www.aozora.gr.jp/cards/000129/card2078.html" },
  { id: "sangokushi",   url: "https://www.aozora.gr.jp/cards/001562/card52409.html" },
  { id: "viyonnot",     url: "https://www.aozora.gr.jp/cards/000035/card2253.html" },
];

async function main() {
  console.log(`\n=== ひとふみ バッチ追加: ${WORKS.length}作品 ===\n`);

  let completed = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];

  for (const work of WORKS) {
    const jsonPath = join(WORKS_DIR, `${work.id}.json`);

    // 既に生成済みならスキップ
    if (existsSync(jsonPath)) {
      console.log(`✓ [SKIP] ${work.id} — 既に存在`);
      skipped++;
      continue;
    }

    console.log(`\n▶ [${completed + skipped + failed + 1}/${WORKS.length}] ${work.id} を処理中...`);
    console.log(`  URL: ${work.url}`);

    try {
      execSync(
        `node scripts/add-work.mjs --url "${work.url}" --id "${work.id}"`,
        {
          cwd: join(__dirname, ".."),
          env: { ...process.env },
          stdio: "inherit",
          timeout: 3600000, // 60分タイムアウト（長編対応）
        },
      );
      completed++;
      console.log(`✓ [DONE] ${work.id} — 完了 (${completed}/${WORKS.length - skipped})`);
    } catch (err) {
      failed++;
      errors.push({ id: work.id, error: err.message });
      console.error(`✗ [FAIL] ${work.id} — ${err.message}`);
      // 失敗しても次の作品に進む
    }
  }

  console.log(`\n=== 結果 ===`);
  console.log(`完了: ${completed}`);
  console.log(`スキップ: ${skipped}`);
  console.log(`失敗: ${failed}`);
  if (errors.length > 0) {
    console.log(`\n失敗した作品:`);
    for (const e of errors) {
      console.log(`  - ${e.id}: ${e.error}`);
    }
  }
}

main().catch(console.error);
