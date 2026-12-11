/**
 * 各作品の「読みやすい」版を Claude API で生成するスクリプト。
 * 使い方: ANTHROPIC_API_KEY=sk-... node scripts/generate-readable.mjs
 */
import { syncPunchlineIds } from "./lib/punchline-sections.mjs";
import Anthropic from "@anthropic-ai/sdk";
import { generateText, stripMetaNotes } from "./lib/claude-api.mjs";
import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKS_DIR = join(__dirname, "../src/data/works");

const client = new Anthropic();

const SYSTEM_PROMPT = `あなたは日本文学のリライト専門家です。青空文庫の古典文学作品を、10代〜20代の若者が読みやすい現代日本語にリライトしてください。

ルール：
- 文語体・古語を自然な現代語に変換する（「〜ぬ」→「〜ない」、「〜たり」→「〜した」等）
- 難読漢字にはふりがなを（）で付ける
- 一文が長すぎる場合は適度に分割する
- 段落構成はそのまま維持する
- 会話文の「」はそのまま残す
- 作者の文体の雰囲気やリズム感はできる限り残す
- 意味を変えない、内容を省略しない
- ルビ表記の「（かな）」が既にある場合はそのまま残す
- 改行・空行の構造を維持する
- リライト結果のテキストのみを出力する（説明や注釈は不要）`;

const WORK_FILES = [
  "akaifune.json",
  "akairousoku.json",
  "amedama.json",
  "asa.json",
  "katachi.json",
  "kitsune.json",
  "kshoten.json",
  "matsu.json",
  "ougonfukei.json",
  "toujurou.json",
];

async function generateReadable(originalText, title, sectionTitle) {
  const userPrompt = `以下は${title}の「${sectionTitle}」セクションの原文です。読みやすい現代語版にリライトしてください。\n\n${originalText}`;

  const responseText = await generateText(client, {
    maxTokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }],
  });

  return stripMetaNotes(responseText);
}

async function processWork(filename) {
  const filepath = join(WORKS_DIR, filename);
  const data = JSON.parse(readFileSync(filepath, "utf-8"));
  const title = data.title;

  console.log(`\n📖 ${title} (${data.sections.length} sections)`);

  for (let i = 0; i < data.sections.length; i++) {
    const section = data.sections[i];
    const original = section.original;

    // Skip if already has different readable text
    if (section.readable !== section.original && section.readable.length > 100) {
      console.log(`  ✓ ${section.title} — already has readable version`);
      continue;
    }

    // For very long sections, split into chunks
    if (original.length > 6000) {
      console.log(`  ⏳ ${section.title} (${original.length} chars, chunked)...`);
      const chunks = splitIntoChunks(original, 5000);
      let readable = "";
      for (let c = 0; c < chunks.length; c++) {
        console.log(`    chunk ${c + 1}/${chunks.length}...`);
        const result = await generateReadable(chunks[c], title, section.title);
        readable += (readable ? "\n\n" : "") + result;
        // Rate limiting
        await sleep(500);
      }
      section.readable = readable;
    } else {
      console.log(`  ⏳ ${section.title} (${original.length} chars)...`);
      section.readable = await generateReadable(original, title, section.title);
      await sleep(500);
    }

    console.log(`  ✅ ${section.title} done (${section.readable.length} chars)`);

    // Save after each section (resume-friendly)
    // readable が変わると一文の入るセクションも変わりうるので、一覧を本文に合わせる
    syncPunchlineIds(data);
    writeFileSync(filepath, JSON.stringify(data, null, 2), "utf-8");
  }

  console.log(`✅ ${title} complete`);
}

function splitIntoChunks(text, maxChars) {
  const chunks = [];
  let remaining = text;
  while (remaining.length > maxChars) {
    // Find a paragraph break near maxChars
    let breakPoint = remaining.lastIndexOf("\n\n", maxChars);
    if (breakPoint < maxChars * 0.5) {
      breakPoint = remaining.lastIndexOf("\n", maxChars);
    }
    if (breakPoint < maxChars * 0.3) {
      breakPoint = maxChars;
    }
    chunks.push(remaining.slice(0, breakPoint).trim());
    remaining = remaining.slice(breakPoint).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Main
async function main() {
  console.log("🚀 読みやすい版の生成を開始します...");
  console.log(`対象: ${WORK_FILES.length} 作品\n`);

  for (const filename of WORK_FILES) {
    try {
      await processWork(filename);
    } catch (err) {
      console.error(`❌ ${filename}: ${err.message}`);
    }
  }

  console.log("\n🎉 全作品の処理が完了しました！");
}

main();
