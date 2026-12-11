#!/usr/bin/env node
/**
 * Use Claude API to generate high-quality readable versions
 * for all 33 Genji Monogatari chapters.
 */
import { syncPunchlineIds } from "./lib/punchline-sections.mjs";
import Anthropic from "@anthropic-ai/sdk";
import { generateText, stripMetaNotes } from "./lib/claude-api.mjs";
import { readFileSync, writeFileSync } from "fs";

const API_KEY = process.env.ANTHROPIC_API_KEY;
const WORKS_DIR = "/Users/fumiyamifune/Desktop/hitofumi/src/data/works";

const client = new Anthropic({ apiKey: API_KEY });

const SYSTEM_PROMPT = `あなたは「ひとふみ」のreadableテキスト生成AIです。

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
- 文章量（原文の80%〜120%の範囲で）

### ジャンル固有ルール: 古典の近代語訳
- 宮廷用語・古典特有の役職名には初出時に（）で説明を付ける
  例: 女御（にょご＝天皇の妃の一つ）
- 敬語の多層構造を整理する（尊敬→丁寧程度に簡略化）
- 和歌はそのまま残し、直後に（大意：〜）を付ける
- 「〜のである」「〜であった」は残してよい（格調を保つため）`;

async function modernizeSection(text) {
  const responseText = await generateText(client, {
    maxTokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `以下の与謝野晶子訳・源氏物語テキストを現代語化してください。テキストのみ返してください。\n\n${text}`,
      },
    ],
  });

  return stripMetaNotes(responseText);
}

async function processChapter(num) {
  const path = `${WORKS_DIR}/genji_${num}.json`;
  const work = JSON.parse(readFileSync(path, "utf-8"));

  let changed = 0;
  for (let si = 0; si < work.sections.length; si++) {
    const section = work.sections[si];
    const charCount = section.original.length;
    process.stdout.write(`  Section ${si + 1}/${work.sections.length} (${charCount} chars)...`);

    try {
      const readable = await modernizeSection(section.original);
      if (readable && readable.length > charCount * 0.5) {
        section.readable = readable;
        changed++;
        console.log(" OK");
      } else {
        console.log(" SKIP (too short)");
      }
    } catch (e) {
      console.log(` ERROR: ${e.message}`);
      // Retry once after delay
      await new Promise((r) => setTimeout(r, 5000));
      try {
        const readable = await modernizeSection(section.original);
        if (readable && readable.length > charCount * 0.5) {
          section.readable = readable;
          changed++;
          console.log("  Retry OK");
        }
      } catch (e2) {
        console.log(`  Retry FAILED: ${e2.message}`);
      }
    }

    // Rate limit: small delay between sections
    await new Promise((r) => setTimeout(r, 500));
  }

  // readable が変わると一文の入るセクションも変わりうるので、一覧を本文に合わせる
  syncPunchlineIds(work);
  writeFileSync(path, JSON.stringify(work, null, 2) + "\n", "utf-8");
  return changed;
}

async function main() {
  console.log("=== Genji Readable Generation (Claude API) ===\n");

  let totalChanged = 0;
  for (let i = 1; i <= 33; i++) {
    const num = String(i).padStart(2, "0");
    const path = `${WORKS_DIR}/genji_${num}.json`;
    const work = JSON.parse(readFileSync(path, "utf-8"));
    console.log(`${num} (${work.sections.length} sections):`);

    const changed = await processChapter(num);
    totalChanged += changed;
    console.log(`  => ${changed}/${work.sections.length} sections modernized\n`);
  }

  console.log(`\nDone! ${totalChanged} sections processed.`);
}

main().catch((e) => {
  console.error("Fatal error:", e);
  process.exit(1);
});
