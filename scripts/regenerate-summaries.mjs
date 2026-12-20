#!/usr/bin/env node
/**
 * regenerate-summaries.mjs
 * 作品の文字数に応じた適切な長さのsummaryをClaude APIで再生成する
 *
 * ルール:
 *   char_count <= 2500:  〜100文字
 *   char_count <= 5000:  100〜200文字
 *   char_count <= 10000: 200〜300文字
 *   char_count <= 20000: 300〜400文字
 *   char_count > 20000:  400〜500文字
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-summaries.mjs
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-summaries.mjs --dry-run   # プレビューのみ
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-summaries.mjs --id meros   # 特定作品のみ
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-summaries.mjs --force      # 範囲内でも再生成
 */

import Anthropic from "@anthropic-ai/sdk";
import { generateText } from "./lib/claude-api.mjs";
import { dropRubyMarks } from "./lib/ruby-marks.mjs";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const WORKS_DIR = join(process.cwd(), "src/data/works");
const RATE_LIMIT_MS = 1500;
const DRY_RUN = process.argv.includes("--dry-run");
const FORCE = process.argv.includes("--force");
const TARGET_ID = process.argv.find((a, i) => process.argv[i - 1] === "--id");

const client = new Anthropic();

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** 作品の文字数に応じたあらすじの目標文字数を返す */
function getSummaryRange(charCount) {
  if (charCount <= 2500) return { min: 0, max: 100 };
  if (charCount <= 5000) return { min: 100, max: 200 };
  if (charCount <= 10000) return { min: 200, max: 300 };
  if (charCount <= 20000) return { min: 300, max: 400 };
  return { min: 400, max: 500 };
}

async function generateSummary(title, author, genre, year, charCount, readableText) {
  const { min, max } = getSummaryRange(charCount);
  const snippet = readableText.slice(0, 6000);

  const responseText = await generateText(client, {
    maxTokens: 1024,
    messages: [
      {
        role: "user",
        content: `あなたは日本文学の解説者です。以下の作品のあらすじを${min}〜${max}文字で書いてください。

【ルール】
- 物語の導入・展開・結末を含めた筋書きを簡潔にまとめる
- 随筆・詩・評論など物語性が薄い作品は、内容の要点と特徴をまとめる
- ネタバレを避ける必要はない（あらすじなので結末も書いてよい）
- 読者が「この作品を読みたい」と思える魅力的な文章にする
- 必ず${min}文字以上${max}文字以下にする（厳守）
- 短い作品でも内容の全てを説明しすぎない。核心を押さえつつ余韻を残す
- 作品名・著者名は含めない（前後の文脈で明らか）
- JSON等の形式は不要。あらすじの文章のみを返す

【作品情報】
タイトル: ${title}
著者: ${author}
ジャンル: ${genre}
作品の文字数: 約${charCount}文字
${year > 0 ? `発表年: ${year}年` : ""}

【テキスト冒頭】
${snippet}`,
      },
    ],
  });

  const text = responseText.trim();
  return text;
}

async function main() {
  const files = readdirSync(WORKS_DIR)
    .filter((f) => f.endsWith(".json") && !f.includes("_original"))
    .sort();

  console.log(`対象ファイル: ${files.length}件${DRY_RUN ? " (DRY RUN)" : ""}${FORCE ? " (FORCE)" : ""}`);
  if (TARGET_ID) console.log(`  対象ID: ${TARGET_ID}`);

  let updated = 0;
  let skipped = 0;
  let errors = 0;

  for (const file of files) {
    const filePath = join(WORKS_DIR, file);
    const data = JSON.parse(readFileSync(filePath, "utf-8"));
    const workId = data.work_id;

    if (TARGET_ID && workId !== TARGET_ID) continue;

    const charCount = data.char_count || 0;
    const currentLen = (data.summary || "").length;
    const { min, max } = getSummaryRange(charCount);

    // Skip if already within range (unless --force)
    if (!FORCE && !TARGET_ID && currentLen >= min && currentLen <= max) {
      skipped++;
      continue;
    }

    const status = currentLen < min ? "短すぎ" : currentLen > max ? "長すぎ" : "範囲内";
    console.log(`\n[${updated + skipped + errors + 1}/${files.length}] ${data.title} (${workId}) — 現在${currentLen}字, 目標${min}-${max}字 [${status}]`);

    try {
      // ルビの｜は外して API に渡す（作品ファイルの本文は変えない）
      const readableText = (data.sections || [])
        .map((s) => dropRubyMarks(s.readable || s.original || ""))
        .join("\n\n")
        .slice(0, 8000);

      const newSummary = await generateSummary(
        data.title,
        data.author,
        data.genre || "",
        data.year || 0,
        charCount,
        readableText
      );

      const newLen = newSummary.length;
      console.log(`  生成: ${newLen}字 (目標: ${min}-${max}字)`);

      if (newLen < min * 0.7) {
        console.log(`  [警告] 大幅に短すぎるためスキップ (${newLen}字)`);
        errors++;
        continue;
      }

      // Trim if too long — cut at last sentence boundary within max
      let finalSummary = newSummary;
      if (newLen > max) {
        const cut = newSummary.slice(0, max);
        const endings = ["。", "）", "」", "…", "――"];
        let lastPos = -1;
        for (const e of endings) {
          const idx = cut.lastIndexOf(e);
          if (idx + e.length > lastPos) lastPos = idx + e.length;
        }
        finalSummary = lastPos >= max * 0.6 ? newSummary.slice(0, lastPos) : cut;
        console.log(`  [トリミング] ${newLen}字 → ${finalSummary.length}字`);
      }

      if (DRY_RUN) {
        console.log(`  [DRY RUN] ${finalSummary.slice(0, 80)}...`);
      } else {
        data.summary = finalSummary;
        writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf-8");
        console.log(`  [保存] ${finalSummary.length}字`);
      }
      updated++;
      await sleep(RATE_LIMIT_MS);
    } catch (err) {
      console.error(`  [エラー] ${err.message}`);
      errors++;
      await sleep(RATE_LIMIT_MS);
    }
  }

  console.log(`\n完了: 更新${updated}件, スキップ${skipped}件, エラー${errors}件`);
}

main().catch(console.error);
