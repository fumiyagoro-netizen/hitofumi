#!/usr/bin/env node
/**
 * 既存作品のreadableをClaude Sonnet APIで再生成するスクリプト。
 * 既存のreadableを上書きする（品質向上目的）。
 *
 * 使い方: ANTHROPIC_API_KEY=sk-... node scripts/regenerate-readable.mjs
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

// 共通システムプロンプト（add-work.mjsと同一定義）
const COMMON_SYSTEM_PROMPT = `あなたは「ひとふみ」のreadableテキスト生成AIです。

### サービス概要
「ひとふみ」は、日本の名作文学を若い世代に届けるアプリです。
原文（original）をそのまま読むのが難しい読者のために、原文の「読みやすい版」（readable）を提供しています。

### あなたの役割
原文を、現代の若い読者がスマホで自然に読めるテキストに書き換えることです。
ただし、あなたが作るのは「解説」でも「要約」でもありません。
**作品そのもの**です。読者はこのテキストで作品を「読む」のです。

### ターゲット読者
- 10〜30代、普段は本を読まない
- スマホで読む（長い段落は読み飛ばされやすい）
- 古語・文語体に馴染みがない
- ただし知性はある。子ども扱いはしない

### 絶対に守ること

1. **物語・論旨を一切変えない**
   - 登場人物、場面展開、感情の流れ、結末は原文通り
   - 人物名・地名は変えない
   - 原文にない情報を追加しない
   - 原文にあるエピソードを省略しない

2. **文学としての美しさを可能な限り残す**
   - 印象的な比喩・表現はそのまま活かす
   - リズムのある文はリズムを壊さない
   - 会話文はそのまま残す（「」の中は原則変えない）
   - 作者固有の文体の特徴を尊重する

3. **読みやすさの基準**
   - 辞書なしで意味が取れること
   - 一文が長すぎる場合は自然に分割する（目安60字以内）
   - 段落構成は原文に準拠する
   - **中学3年生までに習わない漢字・熟語にはルビを振る**（形式: 漢字（ふりがな）。例: 邂逅（かいこう）、慟哭（どうこく）、諦観（ていかん）、憂鬱（ゆううつ）、齟齬（そご）。中学3年生までに習う常用漢字にはルビ不要）

### 変えてよいもの
- 文語体 → 口語体（「〜なり」→「〜だ」「〜ぬ」→「〜ない」）
- 旧仮名遣い → 現代仮名遣い（ゐ→い、ゑ→え）
- 旧字体 → 新字体（處→処、國→国）
- 難読語の言い換え（意味が同じ現代語に）
- 冗長な敬語表現の簡略化

### 変えてはいけないもの
- 物語の筋書き・展開・結末
- 登場人物の感情・動機・関係性
- 作者特有の比喩・レトリック
- 会話文の内容（語尾の微調整は可）
- 和歌・詩の原文（ふりがなの追加は可）
- 文章量（原文の80%〜120%の範囲で）`;

// ジャンル固有の追加プロンプト
const GENRE_ADDITIONS = {
  classic: `
### ジャンル固有ルール: 古典の近代語訳
- 宮廷用語・古典特有の役職名には初出時に（）で説明を付ける
  例: 女御（にょご＝天皇の妃の一つ）
- 敬語の多層構造を整理する（尊敬→丁寧程度に簡略化）
- 和歌はそのまま残し、直後に（大意：〜）を付ける
- 「〜のである」「〜であった」は残してよい（格調を保つため）`,

  meiji: `
### ジャンル固有ルール: 明治・大正の文学
- 文語混じりの口語体を自然な現代口語に
- 旧仮名遣いを現代仮名遣いに
- 当時の風俗・制度が分かりにくい箇所は（）で最小限の補足
- 漱石の皮肉、芥川の簡潔さ、太宰の自意識など作家の「声」を残す`,

  poetry: `
### ジャンル固有ルール: 詩
- 詩の改行・行分けは原文通りに保つ
- 難読語にふりがなを付ける程度にとどめる
- 詩の言葉を「散文的に言い換え」ない
- オノマトペ・造語はそのまま残す`,

  essay: `
### ジャンル固有ルール: 随筆・評論
- 論旨の構造を崩さない
- 専門用語は初出時に（）で説明
- 引用部分は原文ママで残す`,

  children: `
### ジャンル固有ルール: 児童文学
- 元々読みやすい文体であることが多い。変更は最小限に
- 方言・独特の言い回しは作品の味なので残す
- ルビ（ふりがな）で対応できる場合は言い換えない`,

  philosophy: `
### ジャンル固有ルール: 哲学・思想
- 論理構造を絶対に崩さない
- 概念語は安易に言い換えず、（）で補足
- 原文の論証の流れを追えるようにする`,

  translation: `
### ジャンル固有ルール: 翻訳文学
- 翻訳調の硬さを自然な日本語に
- ただし原文（外国語）のニュアンスを損なわない
- 文化的背景の補足は最小限に`,

  modern: `
### ジャンル固有ルール: 現代文学
- すでに読みやすい文体であることが多い。変更は最小限に
- 作家の文体を尊重し、不必要な簡略化をしない`,
};

// ジャンルからシステムプロンプトを組み立てる
function getSystemPrompt(genre) {
  const genreAddition = GENRE_ADDITIONS[genre] || GENRE_ADDITIONS.modern;
  return COMMON_SYSTEM_PROMPT + "\n" + genreAddition;
}

// 再生成対象の作品リスト（ファイル名とプロンプトタイプ）
const WORK_FILES = [
  { file: "kokoro.json", prompt: "meiji" },       // こころ (1914)
  { file: "ningen.json", prompt: "modern" },       // 人間失格 (1948)
  { file: "wagahai.json", prompt: "meiji" },       // 吾輩は猫である (1905)
  { file: "dogra.json", prompt: "modern" },        // ドグラ・マグラ (1935)
  { file: "rashomon.json", prompt: "meiji" },      // 羅生門 (1915)
  { file: "ginga.json", prompt: "modern" },        // 銀河鉄道の夜 (1934)
  { file: "meros.json", prompt: "modern" },        // 走れメロス (1940)
  { file: "botchan.json", prompt: "meiji" },       // 坊っちゃん (1906)
  { file: "kumonoito.json", prompt: "meiji" },     // 蜘蛛の糸 (1918)
  { file: "shayo.json", prompt: "modern" },        // 斜陽 (1947)
  { file: "lemon.json", prompt: "meiji" },         // 檸檬 (1925)
  { file: "ningenisu.json", prompt: "meiji" },     // 人間椅子 (1925)
];

async function generateReadable(originalText, title, sectionTitle, systemPrompt) {
  const userPrompt = `以下は「${title}」の「${sectionTitle}」セクションの原文です。読みやすい現代語版にリライトしてください。\n\n${originalText}`;

  const responseText = await generateText(client, {
    maxTokens: 8192,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  return stripMetaNotes(responseText);
}

function splitIntoChunks(text, maxChars) {
  const chunks = [];
  let remaining = text;
  while (remaining.length > maxChars) {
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

async function processWork({ file, prompt }) {
  const filepath = join(WORKS_DIR, file);
  const data = JSON.parse(readFileSync(filepath, "utf-8"));
  const title = data.title;
  const systemPrompt = getSystemPrompt(prompt);

  console.log(`\n📖 ${title} (${data.sections.length} sections, prompt: ${prompt})`);

  for (let i = 0; i < data.sections.length; i++) {
    const section = data.sections[i];
    const original = section.original;

    if (original.length > 6000) {
      console.log(`  ⏳ ${section.title} (${original.length}文字, チャンク処理)...`);
      const chunks = splitIntoChunks(original, 5000);
      let readable = "";
      for (let c = 0; c < chunks.length; c++) {
        console.log(`    chunk ${c + 1}/${chunks.length}...`);
        const result = await generateReadable(chunks[c], title, section.title, systemPrompt);
        readable += (readable ? "\n\n" : "") + result;
        await sleep(500);
      }
      section.readable = readable;
    } else {
      console.log(`  ⏳ ${section.title} (${original.length}文字)...`);
      section.readable = await generateReadable(original, title, section.title, systemPrompt);
      await sleep(500);
    }

    console.log(`    -> ${section.readable.length}文字`);

    // Save after each section (resume-friendly)
    // readable が変わると一文の入るセクションも変わりうるので、一覧を本文に合わせる
    syncPunchlineIds(data);
    writeFileSync(filepath, JSON.stringify(data, null, 2), "utf-8");
  }

  console.log(`✅ ${title} complete`);
}

async function main() {
  console.log("🚀 readable再生成を開始します（Claude Sonnet API）...");
  console.log(`対象: ${WORK_FILES.length} 作品\n`);

  for (const work of WORK_FILES) {
    try {
      await processWork(work);
    } catch (err) {
      console.error(`❌ ${work.file}: ${err.message}`);
    }
  }

  console.log("\n🎉 全作品の処理が完了しました！");
}

main();
