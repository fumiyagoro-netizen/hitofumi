#!/usr/bin/env node
/**
 * 超長編作品（200Kトークン超）のパンチラインを2段階で再生成するスクリプト
 * 第1段階: テキストを分割して各部分から候補を抽出
 * 第2段階: 全候補からベストを選定
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-... node scripts/regenerate-long-punchlines.mjs
 */

import Anthropic from "@anthropic-ai/sdk";
import { generateText, MODEL } from "./lib/claude-api.mjs";
import { syncPunchlineIds } from "./lib/punchline-sections.mjs";
import { dropRubyMarks } from "./lib/ruby-marks.mjs";
import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKS_DIR = join(__dirname, "../src/data/works");
const RATE_LIMIT_MS = 1000;
const MAX_TOKENS_PER_CHUNK = 150000; // 文字数ベースで安全マージン付き

const client = new Anthropic();

const GRADIENT_PALETTE = {
  怒り: ["#E17055", "#D63031"], 決意: ["#0984E3", "#0652DD"],
  孤独: ["#2D3436", "#535C68"], 切なさ: ["#E84393", "#B53471"],
  希望: ["#00B894", "#009432"], 悲しみ: ["#636E72", "#2D3436"],
  喜び: ["#FDCB6E", "#F39C12"], 恐怖: ["#6C5CE7", "#4834D4"],
  驚き: ["#FD79A8", "#E84393"], 共感: ["#74B9FF", "#0984E3"],
  問い: ["#A29BFE", "#6C5CE7"], 哲学: ["#DFE6E9", "#636E72"],
  皮肉: ["#FFEAA7", "#FDCB6E"], 郷愁: ["#FAB1A0", "#E17055"],
  静寂: ["#B2BEC3", "#636E72"], 恋慕: ["#E84393", "#B53471"],
  哀愁: ["#636E72", "#2D3436"], 緊張: ["#6C5CE7", "#4834D4"],
  覚悟: ["#0984E3", "#0652DD"], 慈愛: ["#00B894", "#009432"],
  嫉妬: ["#E17055", "#D63031"], 無常: ["#B2BEC3", "#636E72"],
  好奇心: ["#FDCB6E", "#F39C12"], 狂気: ["#6C5CE7", "#4834D4"],
  ユーモア: ["#FFEAA7", "#FDCB6E"], 諦念: ["#636E72", "#2D3436"],
  畏怖: ["#6C5CE7", "#4834D4"], default: ["#74B9FF", "#0984E3"],
};

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function callClaude(systemPrompt, userPrompt, maxTokens = 4096) {
  const responseText = await generateText(client, {
    maxTokens,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });
  return responseText;
}

async function callClaudeJSON(systemPrompt, userPrompt, maxTokens = 4096) {
  const raw = await callClaude(systemPrompt, userPrompt, maxTokens);
  const jsonMatch = raw.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  const jsonStr = jsonMatch ? jsonMatch[1] : raw;
  try { return JSON.parse(jsonStr.trim()); } catch (e) {
    const i = jsonStr.indexOf("{") !== -1 ? jsonStr.indexOf("{") : jsonStr.indexOf("[");
    if (i >= 0) return JSON.parse(jsonStr.slice(i));
    throw new Error(`JSON パースエラー: ${e.message}`);
  }
}

const WORKS = ["chijin", "faust", "fukuo", "kokoro", "sanshiro", "wagahai", "walden"];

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

### 良いパンチラインとは
1. **「え、どういうこと？」** — 意外性があり、前後が気になる
2. **「わかる、これ自分のことだ」** — 普遍的な感情を言い当てている
3. **「こんな表現があるのか」** — 言葉の力に驚く
4. **「この人、何があったんだろう」** — 人物の背景を知りたくなる

### フォーマットルール
- **文字数: 20〜60字**（厳守）
- **完結した一文**であること
- readableテキスト内に**実在する文の正確な引用**であること`;

const SELECT_SYSTEM = `あなたは「ひとふみ」のパンチライン最終選定AIです。
候補リストから、最もインパクトのあるパンチラインを厳選してください。
文学的価値ではなく、**本を読まない10〜30代が立ち止まるかどうか**で判断してください。
多様性（感情・位置・タイプ）のバランスも考慮してください。`;

async function processWork(workId) {
  const filePath = join(WORKS_DIR, `${workId}.json`);
  const data = JSON.parse(readFileSync(filePath, "utf8"));
  const author = data.author || "不明";
  const title = data.title || workId;

  console.log(`\n=== ${workId}: ${author}『${title}』 ===`);

  // セクションごとにreadableテキストを取得（ルビの｜は外して API に渡す。作品ファイルの本文は変えない）
  const sections = (data.sections || []).map((s) => ({
    title: s.title,
    text: dropRubyMarks(s.readable || s.original || ""),
  }));

  // テキストをチャンクに分割（MAX_TOKENS_PER_CHUNK文字ごと）
  const chunks = [];
  let current = "";
  let chunkSections = [];
  for (const s of sections) {
    if (current.length + s.text.length > MAX_TOKENS_PER_CHUNK && current.length > 0) {
      chunks.push({ text: current, sections: chunkSections });
      current = "";
      chunkSections = [];
    }
    current += s.text + "\n\n";
    chunkSections.push(s.title);
  }
  if (current) chunks.push({ text: current, sections: chunkSections });

  console.log(`  ${sections.length}セクション → ${chunks.length}チャンクに分割`);

  // 第1段階: 各チャンクから候補抽出
  const allCandidates = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const partLabel = chunks.length > 1 ? `（${i + 1}/${chunks.length}、${chunk.sections[0]}〜${chunk.sections[chunk.sections.length - 1]}）` : "";
    console.log(`  第1段階 チャンク${i + 1}${partLabel}...`);

    const userPrompt = `${author}『${title}』${partLabel}から、パンチライン候補を8〜10個抽出してください。
多めに出して構いません。後のステップで最終選定します。

### この作品について
- ジャンル: ${data.genre || '小説'}
- あらすじ: ${data.one_line || data.summary || ''}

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
      const pls = result.punchlines || [];
      for (const pl of pls) {
        if (pl.text && pl.text.length >= 10 && pl.text.length <= 60) {
          allCandidates.push(pl);
        }
      }
      console.log(`    → ${pls.length}個抽出、${allCandidates.length}個累計`);
    } catch (err) {
      console.error(`    ❌ ${err.message}`);
    }
    await sleep(RATE_LIMIT_MS);
  }

  if (allCandidates.length === 0) {
    console.log("  ❌ 候補なし、スキップ");
    return;
  }

  // 第2段階: 全候補からベスト選定
  const charCount = sections.reduce((s, sec) => s + sec.text.length, 0);
  let targetCount;
  if (charCount <= 50000) targetCount = "8〜12";
  else if (charCount <= 100000) targetCount = "10〜15";
  else targetCount = "12〜16";

  console.log(`  第2段階: ${allCandidates.length}候補から${targetCount}個を最終選定...`);

  const candidateList = allCandidates.map((c, i) =>
    `${i + 1}. [${c.position}] ${c.text} （${c.emotion}/${c.impact_type}）`
  ).join("\n");

  const selectPrompt = `${author}『${title}』のパンチライン候補から、最終的に${targetCount}個を選んでください。

### 選定基準
- この作品を全く知らない20代が、スマホでこの一文だけを見て「何これ、気になる」と思うもの
- emotion・impact_type・positionの多様性を確保
- 文学的価値ではなく**初見のインパクト**

### 候補リスト
${candidateList}

選んだ番号と、各パンチラインの解説・フックをJSONで返してください:
{
  "selected": [
    {
      "index": 1,
      "explanation": "解説（2〜3文。友達に話す口調。150字以内）",
      "hook": "続きが気になる一文（40字以内）"
    }
  ]
}`;

  try {
    const selectResult = await callClaudeJSON(SELECT_SYSTEM, selectPrompt, 4096);
    const selected = selectResult.selected || [];

    const newPunchlines = [];
    let count = 0;
    for (const sel of selected) {
      const idx = sel.index - 1;
      if (idx < 0 || idx >= allCandidates.length) continue;
      const candidate = allCandidates[idx];
      count++;
      newPunchlines.push({
        id: `${workId}-${String(count).padStart(3, "0")}`,
        text: candidate.text,
        emotion: candidate.emotion,
        situation: candidate.situation,
        impact_type: candidate.impact_type,
        position: candidate.position,
        context_hint: candidate.context_hint,
        explanation: sel.explanation,
        hook: sel.hook,
        gradient: GRADIENT_PALETTE[candidate.emotion] || GRADIENT_PALETTE.default,
        tags: [candidate.emotion, candidate.impact_type],
      });
    }

    if (newPunchlines.length > 0) {
      data.punchlines = newPunchlines;
      // セクションごとの一文の一覧（sections[].punchline_ids）を新しいパンチラインに合わせる
      {
        // 新しい一文は古い一文と同じ番号でも別の文なので、古い一覧は当てにせず本文だけで決める
        for (const s of data.sections) s.punchline_ids = [];
        const sync = syncPunchlineIds(data);
        if (sync.unlocated.length || sync.kept.length) console.warn(`  ⚠️ 本文で見つからない一文: ${[...sync.unlocated, ...sync.kept].join(", ")}`);
      }
      writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
      console.log(`  ✅ ${newPunchlines.length}個を最終選定`);
      for (const pl of newPunchlines) {
        console.log(`    ${pl.id} | ${pl.text.length}字 | ${pl.position} | ${pl.text.slice(0, 50)}`);
      }
    }
  } catch (err) {
    console.error(`  ❌ 最終選定エラー: ${err.message}`);
  }
}

async function main() {
  console.log(`超長編パンチライン再生成（2段階方式）: ${WORKS.length}作品`);
  for (const w of WORKS) {
    await processWork(w);
    await sleep(RATE_LIMIT_MS);
  }
  console.log("\n完了！");
}

main().catch(console.error);
