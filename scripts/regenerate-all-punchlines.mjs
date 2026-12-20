#!/usr/bin/env node
/**
 * 源氏物語以外の全作品のパンチラインを品質基準に基づいて再生成するスクリプト
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-all-punchlines.mjs
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-all-punchlines.mjs --only kokoro,ningen,botchan
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-all-punchlines.mjs --skip genji
 */

import Anthropic from "@anthropic-ai/sdk";
import { generateText, MODEL } from "./lib/claude-api.mjs";
import { syncPunchlineIds } from "./lib/punchline-sections.mjs";
import { dropRubyMarks } from "./lib/ruby-marks.mjs";
import { readFileSync, writeFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKS_DIR = join(__dirname, "../src/data/works");
const RATE_LIMIT_MS = 1000;

const client = new Anthropic();

const GRADIENT_PALETTE = {
  怒り:     ["#E17055", "#D63031"],
  決意:     ["#0984E3", "#0652DD"],
  孤独:     ["#2D3436", "#535C68"],
  切なさ:   ["#E84393", "#B53471"],
  希望:     ["#00B894", "#009432"],
  悲しみ:   ["#636E72", "#2D3436"],
  喜び:     ["#FDCB6E", "#F39C12"],
  恐怖:     ["#6C5CE7", "#4834D4"],
  驚き:     ["#FD79A8", "#E84393"],
  共感:     ["#74B9FF", "#0984E3"],
  問い:     ["#A29BFE", "#6C5CE7"],
  哲学:     ["#DFE6E9", "#636E72"],
  皮肉:     ["#FFEAA7", "#FDCB6E"],
  郷愁:     ["#FAB1A0", "#E17055"],
  静寂:     ["#B2BEC3", "#636E72"],
  恋慕:     ["#E84393", "#B53471"],
  哀愁:     ["#636E72", "#2D3436"],
  緊張:     ["#6C5CE7", "#4834D4"],
  覚悟:     ["#0984E3", "#0652DD"],
  慈愛:     ["#00B894", "#009432"],
  嫉妬:     ["#E17055", "#D63031"],
  無常:     ["#B2BEC3", "#636E72"],
  好奇心:   ["#FDCB6E", "#F39C12"],
  狂気:     ["#6C5CE7", "#4834D4"],
  ユーモア: ["#FFEAA7", "#FDCB6E"],
  諦念:     ["#636E72", "#2D3436"],
  畏怖:     ["#6C5CE7", "#4834D4"],
  default:  ["#74B9FF", "#0984E3"],
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function callClaude(systemPrompt, userPrompt, maxTokens = 4096) {
  const responseText = await generateText(client, {
    maxTokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });
  return responseText;
}

async function callClaudeJSON(systemPrompt, userPrompt, maxTokens = 4096) {
  const raw = await callClaude(systemPrompt, userPrompt, maxTokens);
  const jsonMatch = raw.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  const jsonStr = jsonMatch ? jsonMatch[1] : raw;
  try {
    return JSON.parse(jsonStr.trim());
  } catch (e) {
    const bracketStart = jsonStr.indexOf("{") !== -1 ? jsonStr.indexOf("{") : jsonStr.indexOf("[");
    if (bracketStart >= 0) {
      return JSON.parse(jsonStr.slice(bracketStart));
    }
    throw new Error(`JSON パースエラー: ${e.message}\n応答: ${raw.slice(0, 500)}`);
  }
}

// CLI args
const args = process.argv.slice(2);
let onlyWorks = null;
let skipPrefix = "genji_"; // デフォルトで源氏物語をスキップ
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--only" && args[i + 1]) {
    onlyWorks = args[++i].split(",");
    skipPrefix = null;
  }
  if (args[i] === "--skip" && args[i + 1]) {
    skipPrefix = args[++i];
  }
}

const SYSTEM_PROMPT = `あなたは「ひとふみ」のパンチライン選定AIです。

### サービス概要
「ひとふみ」は、日本の名作文学から心に刺さる一文（＝ひとふみ）を切り出し、
そこから作品全文の読書体験へとつなげるアプリです。

### あなたの役割
作品のreadableテキストから、ユーザーが「この作品を読んでみたい」と
思うきっかけになる一文を厳選することです。
文学的に優れた一文を選ぶのではなく、
**本を読まない人が立ち止まる一文**を選んでください。

### ターゲットユーザー
- 10〜30代、古典文学に馴染みがない
- スマホでSNSのようにスクロールしている
- 「何を読めばいいかわからない」読書初心者
- 長い文章より、短いフレーズに反応する

### 良いパンチラインとは
以下のうち1つ以上を満たす一文です:

1. **「え、どういうこと？」** — 意外性があり、前後が気になる
   例: 「恥の多い生涯を送って来ました。」

2. **「わかる、これ自分のことだ」** — 普遍的な感情を言い当てている
   例: 「智に働けば角が立つ。情に棹させば流される。」

3. **「こんな表現があるのか」** — 言葉の力に驚く
   例: 「メロスは激怒した。」

4. **「この人、何があったんだろう」** — 人物の背景を知りたくなる
   例: 「吾輩は猫である。名前はまだ無い。」

### 避けるべきパンチライン
- 文脈がないと意味がわからない文（人名・状況に依存しすぎ）
- 風景描写・状況説明だけの文（「春の日は暖かかった」のような）
- 文が途中で切れている（「〜であるが」「〜のを」で終わる）
- 教科書的に有名すぎる一文ばかり（1個までは可）
- 和歌と散文が混在した文（和歌なら和歌だけ）

### フォーマットルール
- **文字数: 20〜60字**（厳守。理想は30〜50字）
- **完結した一文**であること
- readableテキスト内に**実在する文の正確な引用**であること（一字一句正確に）

### 多様性
- emotion（感情）を散らす
- impact_type（共感・驚き・問い）をバランスよく
- position（冒頭〜ラスト）を散らす。中盤を厚めに
- 「冒頭」は作品の第1〜3文目から選ぶ場合のみ`;

async function processWork(filename) {
  const filePath = join(WORKS_DIR, filename);
  const data = JSON.parse(readFileSync(filePath, "utf8"));
  const workId = data.work_id || filename.replace(".json", "");
  const title = data.title || workId;
  const author = data.author || "不明";

  console.log(`\n=== ${workId}: ${author}『${title}』 ===`);

  // readableテキストを全文結合（ルビの｜は外して API に渡し、引用もそれと比べる。作品ファイルの本文は変えない）
  const readableText = (data.sections || [])
    .map((s) => dropRubyMarks(s.readable || s.original || ""))
    .join("\n\n");

  if (!readableText || readableText.length < 100) {
    console.log("  ⚠ readableテキストが短すぎます、スキップ");
    return;
  }

  const charCount = readableText.length;
  let targetCount;
  if (charCount <= 5000) targetCount = "3〜5";
  else if (charCount <= 20000) targetCount = "5〜8";
  else if (charCount <= 50000) targetCount = "8〜12";
  else if (charCount <= 100000) targetCount = "10〜15";
  else targetCount = "12〜16";

  const LONG_WORK_THRESHOLD = 150000;
  console.log(`  文字数: ${charCount}字 → 目安: ${targetCount}個${charCount > LONG_WORK_THRESHOLD ? ' ⚡2段階方式' : ''}`);

  // テキスト長に応じて通常方式 or 2段階方式を自動選択
  let rawPunchlines;
  try {
    if (charCount > LONG_WORK_THRESHOLD) {
      rawPunchlines = await extractLongWork(data.sections || [], { author, title, genre: data.genre, year: data.year, one_line: data.one_line, summary: data.summary }, targetCount);
    } else {
      const userPrompt = `${author}『${title}』からパンチライン（ひとふみ）を${targetCount}個厳選してください。

### この作品について
- ジャンル: ${data.genre || '小説'}
- 時代: ${data.year || '不明'}年
- あらすじ: ${data.one_line || data.summary || ''}

### 選定の心構え
この作品を全く知らない20代が、スマホでこの一文だけを見ます。
「何これ、気になる」と思わせる一文を選んでください。
文学的な価値ではなく、**初見のインパクト**で選んでください。

JSONのみを返してください:
{
  "punchlines": [
    {
      "text": "readableテキストからの正確な引用（20〜60字）",
      "emotion": "感情タグ1語（例: 怒り, 決意, 孤独, 切なさ, 希望, 悲しみ, 喜び, 恐怖, 恋慕, 哀愁, 無常, 覚悟, 慈愛, 皮肉, 郷愁, 静寂, 好奇心, 狂気, ユーモア, 諦念, 畏怖）",
      "situation": "〜のとき（読者がこの言葉に出会うべき場面）",
      "impact_type": "共感 or 驚き or 問い",
      "position": "冒頭 or 序盤 or 中盤 or 終盤 or ラスト",
      "context_hint": "この一文が登場する場面の短い説明（80字以内）",
      "explanation": "解説（2〜3文。友達に話すような口調で。この一文の何がすごいのか、背景に何があるのかを伝える。150字以内）",
      "hook": "続きが気になる一文（40字以内。「この後どうなると思う？」的な引き）"
    }
  ]
}

=== readableテキスト ===
${readableText}`;
      const result = await callClaudeJSON(SYSTEM_PROMPT, userPrompt, 8192);
      rawPunchlines = result.punchlines || [];
    }
  } catch (err) {
    console.error(`  ❌ エラー: ${err.message}`);
    return;
  }

  // バリデーション
  const normalizedReadable = readableText.replace(/\s+/g, "");
  const validated = [];
  for (const pl of rawPunchlines) {
    if (!pl.text || pl.text.length < 10) {
      console.log(`    ⚠ スキップ（短すぎ）: ${pl.text}`);
      continue;
    }
    if (pl.text.length > 60) {
      console.log(`    ⚠ スキップ（長すぎ ${pl.text.length}字）: ${pl.text.slice(0, 40)}...`);
      continue;
    }
    const normalizedText = dropRubyMarks(pl.text).replace(/\s+/g, "");
    if (!normalizedReadable.includes(normalizedText)) {
      const partial = normalizedText.slice(0, Math.min(20, normalizedText.length));
      if (!normalizedReadable.includes(partial)) {
        console.log(`    ⚠ スキップ（テキスト内に不在）: ${pl.text.slice(0, 40)}...`);
        continue;
      }
    }
    validated.push(pl);
  }

  if (validated.length === 0) {
    console.log("  ❌ 有効なパンチラインなし、既存を維持");
    return;
  }

  const newPunchlines = [];
  let count = 0;
  for (const pl of validated) {
    count++;
    const id = `${workId}-${String(count).padStart(3, "0")}`;
    newPunchlines.push({
      id, text: pl.text, emotion: pl.emotion, situation: pl.situation,
      impact_type: pl.impact_type, position: pl.position,
      context_hint: pl.context_hint, explanation: pl.explanation, hook: pl.hook,
      gradient: GRADIENT_PALETTE[pl.emotion] || GRADIENT_PALETTE.default,
      tags: [pl.emotion, pl.impact_type],
    });
  }

  data.punchlines = newPunchlines;
  // セクションごとの一文の一覧（sections[].punchline_ids）を新しいパンチラインに合わせる
  {
    // 新しい一文は古い一文と同じ番号でも別の文なので、古い一覧は当てにせず本文だけで決める
    for (const s of data.sections) s.punchline_ids = [];
    const sync = syncPunchlineIds(data);
    if (sync.unlocated.length || sync.kept.length) console.warn(`  ⚠️ 本文で見つからない一文: ${[...sync.unlocated, ...sync.kept].join(", ")}`);
  }
  writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");

  console.log(`  ✅ ${newPunchlines.length}個のパンチラインを生成`);
  for (const pl of newPunchlines) {
    console.log(`    ${pl.id} | ${pl.text.length}字 | ${pl.position} | ${pl.text.slice(0, 50)}`);
  }
}

async function main() {
  const files = readdirSync(WORKS_DIR)
    .filter((f) => f.endsWith(".json"))
    .filter((f) => {
      if (onlyWorks) return onlyWorks.some((w) => f === `${w}.json`);
      if (skipPrefix) return !f.startsWith(skipPrefix);
      return true;
    })
    .sort();

  console.log(`パンチライン再生成: ${files.length}作品`);
  console.log(`モデル: ${MODEL}\n`);

  let processed = 0;
  let errors = 0;

  for (const file of files) {
    try {
      await processWork(file);
      processed++;
    } catch (err) {
      console.error(`  ❌ ${file}: ${err.message}`);
      errors++;
    }
    await sleep(RATE_LIMIT_MS);
  }

  console.log(`\n完了！ 処理: ${processed}作品, エラー: ${errors}作品`);
}

// --- 2段階方式: 超長編用 ---
async function extractLongWork(sections, metadata, targetCount) {
  const CHUNK_MAX = 150000;
  const chunks = [];
  let currentText = "";
  let currentSections = [];
  for (const s of sections) {
    const sText = dropRubyMarks(s.readable || s.original || "");
    if (currentText.length + sText.length > CHUNK_MAX && currentText.length > 0) {
      chunks.push({ text: currentText, sections: currentSections });
      currentText = "";
      currentSections = [];
    }
    currentText += sText + "\n\n";
    currentSections.push(s.title);
  }
  if (currentText) chunks.push({ text: currentText, sections: currentSections });

  console.log(`    ${sections.length}セクション → ${chunks.length}チャンクに分割`);

  const allCandidates = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const partLabel = `（${i + 1}/${chunks.length}）`;
    console.log(`    第1段階 チャンク${i + 1}${partLabel}...`);

    const userPrompt = `${metadata.author}『${metadata.title}』${partLabel}から、パンチライン候補を8〜10個抽出してください。
多めに出して構いません。後のステップで最終選定します。

### この作品について
- ジャンル: ${metadata.genre || '小説'}
- あらすじ: ${metadata.one_line || metadata.summary || ''}

JSONのみを返してください:
{
  "punchlines": [
    {
      "text": "正確な引用（20〜60字）",
      "emotion": "感情タグ1語",
      "situation": "〜のとき",
      "impact_type": "共感 or 驚き or 問い",
      "position": "冒頭 or 序盤 or 中盤 or 終盤 or ラスト",
      "context_hint": "場面説明（80字以内）"
    }
  ]
}

=== テキスト ===
${chunk.text}`;

    try {
      const result = await callClaudeJSON(SYSTEM_PROMPT, userPrompt, 4096);
      for (const pl of (result.punchlines || [])) {
        if (pl.text && pl.text.length >= 10 && pl.text.length <= 60) allCandidates.push(pl);
      }
      console.log(`      → 累計${allCandidates.length}個`);
    } catch (err) {
      console.error(`      ❌ ${err.message}`);
    }
    await sleep(RATE_LIMIT_MS);
  }

  if (allCandidates.length === 0) return [];

  console.log(`    第2段階: ${allCandidates.length}候補から${targetCount}個を最終選定...`);
  const candidateList = allCandidates.map((c, i) =>
    `${i + 1}. [${c.position}] ${c.text} （${c.emotion}/${c.impact_type}）`
  ).join("\n");

  const selectPrompt = `${metadata.author}『${metadata.title}』のパンチライン候補から、最終的に${targetCount}個を選んでください。

### 選定基準
- 初見のインパクトで選ぶ。emotion・impact_type・positionの多様性を確保

### 候補リスト
${candidateList}

選んだ番号と解説・フックをJSONで返してください:
{
  "selected": [
    { "index": 1, "explanation": "解説（150字以内）", "hook": "フック（40字以内）" }
  ]
}`;

  const selectResult = await callClaudeJSON(
    `あなたは「ひとふみ」のパンチライン最終選定AIです。本を読まない10〜30代が立ち止まるかどうかで判断してください。`,
    selectPrompt, 4096
  );

  const finalPunchlines = [];
  for (const sel of (selectResult.selected || [])) {
    const idx = sel.index - 1;
    if (idx < 0 || idx >= allCandidates.length) continue;
    const c = allCandidates[idx];
    finalPunchlines.push({
      text: c.text, emotion: c.emotion, situation: c.situation,
      impact_type: c.impact_type, position: c.position, context_hint: c.context_hint,
      explanation: sel.explanation, hook: sel.hook,
    });
  }
  return finalPunchlines;
}

main().catch(console.error);
