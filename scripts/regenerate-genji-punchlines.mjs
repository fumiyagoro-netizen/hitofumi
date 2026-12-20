#!/usr/bin/env node
/**
 * 源氏物語33帖のパンチラインを品質基準に基づいて再生成するスクリプト
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-genji-punchlines.mjs
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-genji-punchlines.mjs --start 10 --end 15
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
const RATE_LIMIT_MS = 800;

const client = new Anthropic();

// 感情 → グラデーションのプリセットパレット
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

// Parse CLI args
const args = process.argv.slice(2);
let startNum = 1, endNum = 33;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--start" && args[i + 1]) startNum = parseInt(args[++i]);
  if (args[i] === "--end" && args[i + 1]) endNum = parseInt(args[++i]);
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

async function processChapter(num) {
  const padded = String(num).padStart(2, "0");
  const filePath = join(WORKS_DIR, `genji_${padded}.json`);
  const data = JSON.parse(readFileSync(filePath, "utf8"));

  console.log(`\n=== genji_${padded}: ${data.title} ===`);

  // readable テキストを全文結合（ルビの｜は外して API に渡し、引用もそれと比べる。作品ファイルの本文は変えない）
  const readableText = data.sections
    .map((s) => dropRubyMarks(s.readable || s.original || ""))
    .join("\n\n");

  const charCount = readableText.length;
  // 文字数に応じてパンチライン数を決定（帖は短いので3-5が適切）
  const targetCount = charCount < 5000 ? 3 : charCount < 10000 ? 4 : 5;

  const userPrompt = `${data.author || '紫式部'}『${data.title}』（源氏物語 第${padded}帖）からパンチライン（ひとふみ）を${targetCount}個厳選してください。

### この作品について
- ジャンル: ${data.genre || '古典'}
- 時代: ${data.year || '1008'}年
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

  try {
    const result = await callClaudeJSON(SYSTEM_PROMPT, userPrompt, 8192);
    const punchlines = result.punchlines || [];

    // バリデーション
    const validated = [];
    for (const pl of punchlines) {
      if (!pl.text || pl.text.length < 10) {
        console.log(`  ⚠ スキップ（短すぎ）: ${pl.text}`);
        continue;
      }
      if (pl.text.length > 60) {
        console.log(`  ⚠ スキップ（長すぎ ${pl.text.length}字）: ${pl.text.slice(0, 40)}...`);
        continue;
      }
      // テキスト内に存在するか確認（完全一致）
      const normalized = dropRubyMarks(pl.text).replace(/\s+/g, "");
      const sourceNormalized = readableText.replace(/\s+/g, "");
      if (!sourceNormalized.includes(normalized)) {
        console.log(`  ⚠ テキスト内に見つからず: ${pl.text.slice(0, 40)}...`);
        // 厳密でなくてもある程度一致していればOK（APIが句読点を微調整することがある）
        const partialMatch = normalized.slice(0, Math.min(20, normalized.length));
        if (!sourceNormalized.includes(partialMatch)) {
          console.log(`    → 部分一致もなし、スキップ`);
          continue;
        }
        console.log(`    → 部分一致あり、採用`);
      }
      validated.push(pl);
    }

    if (validated.length === 0) {
      console.log(`  ❌ 有効なパンチラインなし、スキップ`);
      return;
    }

    // 既存のpunchlinesを保持しつつ、書きだし（冒頭）は保持するか判断
    const existingOpenings = data.punchlines.filter(
      (p) => p.position === "冒頭" && p.text.length <= 60
    );

    // 新しいパンチラインにID付与
    const newPunchlines = [];
    let count = 0;

    // 既存の短い冒頭を維持
    for (const op of existingOpenings) {
      // 新しいパンチラインに冒頭があればそちらを優先
      const hasNewOpening = validated.some((v) => v.position === "冒頭");
      if (!hasNewOpening) {
        newPunchlines.push(op);
        count++;
      }
    }

    for (const pl of validated) {
      count++;
      const id = `genji_${padded}-${String(count).padStart(3, "0")}`;
      newPunchlines.push({
        id,
        text: pl.text,
        emotion: pl.emotion,
        situation: pl.situation,
        impact_type: pl.impact_type,
        position: pl.position,
        context_hint: pl.context_hint,
        explanation: pl.explanation,
        hook: pl.hook,
        gradient: GRADIENT_PALETTE[pl.emotion] || GRADIENT_PALETTE.default,
        tags: [pl.emotion, pl.impact_type],
      });
    }

    // データ更新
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

  } catch (err) {
    console.error(`  ❌ エラー: ${err.message}`);
  }
}

// メイン処理
async function main() {
  console.log(`源氏物語パンチライン再生成: ${startNum}〜${endNum}帖`);
  console.log(`モデル: ${MODEL}`);

  for (let i = startNum; i <= endNum; i++) {
    await processChapter(i);
    await sleep(RATE_LIMIT_MS);
  }

  console.log("\n完了！");
}

main().catch(console.error);
