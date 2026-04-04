#!/usr/bin/env node
/**
 * 青空文庫から作品を自動取得し、Claude API で解析・生成して
 * ひとふみアプリ用の JSON データを作成するパイプラインスクリプト。
 *
 * 使い方:
 *   ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs \
 *     --url "https://www.aozora.gr.jp/cards/000035/card270.html" \
 *     --id fugaku
 *
 * 各ステップ:
 *   1. 青空文庫カードページからテキスト取得
 *   2. メタデータ抽出 (Claude API)
 *   3. セクション分割 (Claude API)
 *   4. パンチライン抽出 (Claude API)
 *   5. 解説・フック生成 (Claude API)
 *   6. 読みやすい版生成 (Claude API)
 *   7. サマリー・キャッチコピー生成 (Claude API)
 *   8. グラデーション割当
 *   9. JSON 書き出し
 */

import Anthropic from "@anthropic-ai/sdk";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import https from "https";
import http from "http";

// ---------------------------------------------------------------------------
// 定数・設定
// ---------------------------------------------------------------------------

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKS_DIR = join(__dirname, "../src/data/works");
const MODEL = "claude-sonnet-4-20250514";
const RATE_LIMIT_MS = 500;
const MAX_RETRIES = 1;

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
  default:  ["#74B9FF", "#0984E3"],
};

// ---------------------------------------------------------------------------
// CLI 引数パース（依存なし）
// ---------------------------------------------------------------------------

function parseArgs() {
  const args = process.argv.slice(2);
  const parsed = { url: null, id: null, genre: null, readable: null };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--url" && args[i + 1]) {
      parsed.url = args[++i];
    } else if (args[i] === "--id" && args[i + 1]) {
      parsed.id = args[++i];
    } else if (args[i] === "--genre" && args[i + 1]) {
      parsed.genre = args[++i];
    } else if (args[i] === "--readable" && args[i + 1]) {
      parsed.readable = args[++i];
    }
  }

  if (!parsed.url || !parsed.id) {
    console.error("使い方: ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs --url <青空文庫カードURL> --id <work_id> [--genre <ジャンル>] [--readable <ファイルパス>]");
    console.error("例:     node scripts/add-work.mjs --url \"https://www.aozora.gr.jp/cards/000035/card270.html\" --id fugaku");
    console.error("\nオプション:");
    console.error("  --genre <ジャンル>    ジャンルを手動指定（省略時: 自動判定）");
    console.error("    classic    古典の現代語訳（源氏物語等）");
    console.error("    poetry     詩・韻文");
    console.error("    meiji      明治・大正の文学");
    console.error("    essay      随筆・評論");
    console.error("    children   児童文学");
    console.error("    philosophy 哲学・思想");
    console.error("    translation 翻訳文学");
    console.error("  --readable <パス>    手動作成のreadableテキストファイル（省略時: APIで自動生成）");
    console.error("                       セクション区切りは「---」行で分割");
    process.exit(1);
  }

  // --readable が指定された場合、ファイルの存在を確認
  if (parsed.readable && !existsSync(parsed.readable)) {
    console.error(`[エラー] readableファイルが見つかりません: ${parsed.readable}`);
    process.exit(1);
  }

  return parsed;
}

// ---------------------------------------------------------------------------
// ユーティリティ
// ---------------------------------------------------------------------------

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** HTTPS/HTTP で URL の内容を取得する */
function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    client.get(url, { headers: { "User-Agent": "HitofumiBot/1.0" } }, (res) => {
      // リダイレクト対応
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const redirectUrl = new URL(res.headers.location, url).href;
        return fetchUrl(redirectUrl).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    }).on("error", reject);
  });
}

/** HTML からテキストを抽出（ルビを 漢字（かな） 形式に変換） */
function htmlToText(html) {
  let text = html;

  // Shift_JIS / EUC-JP のメタ情報は既にデコード済みの前提

  // <ruby> タグ内のルビを処理: <ruby><rb>漢字</rb><rp>(</rp><rt>かな</rt><rp>)</rp></ruby>
  // パターン1: <ruby>漢字<rp>(</rp><rt>かな</rt><rp>)</rp></ruby>
  text = text.replace(/<ruby[^>]*>(.*?)<\/ruby>/gis, (match, inner) => {
    // rb の中身（またはテキスト直書き）
    const rbMatch = inner.match(/<rb[^>]*>(.*?)<\/rb>/is);
    const rtMatch = inner.match(/<rt[^>]*>(.*?)<\/rt>/is);
    if (rtMatch) {
      const base = rbMatch ? rbMatch[1] : inner.replace(/<[^>]+>/g, "").replace(rtMatch[1], "").trim();
      const ruby = rtMatch[1].replace(/<[^>]+>/g, "").trim();
      if (base && ruby) return `${base}（${ruby}）`;
      if (base) return base;
    }
    return inner.replace(/<[^>]+>/g, "");
  });

  // 青空文庫独自のルビ記法: ｜漢字《かな》 → 漢字（かな）
  text = text.replace(/[｜|]([^《]+)《([^》]+)》/g, "$1（$2）");
  // ルビ記法（先頭パイプなし）: 漢字《かな》
  text = text.replace(/([一-龥々]+)《([^》]+)》/g, "$1（$2）");

  // <br> → 改行
  text = text.replace(/<br\s*\/?>/gi, "\n");
  // <p> → 改行
  text = text.replace(/<\/p>/gi, "\n");
  // <div> 閉じ → 改行
  text = text.replace(/<\/div>/gi, "\n");

  // 残りの HTML タグを除去
  text = text.replace(/<[^>]+>/g, "");

  // HTML エンティティをデコード
  text = text.replace(/&lt;/g, "<");
  text = text.replace(/&gt;/g, ">");
  text = text.replace(/&amp;/g, "&");
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code)));
  text = text.replace(/&nbsp;/g, " ");

  // 連続する空行を2つまでに制限
  text = text.replace(/\n{3,}/g, "\n\n");
  // 行頭末の空白を整理
  text = text.split("\n").map((l) => l.trim()).join("\n");
  // 先頭末尾の空白
  text = text.trim();

  return text;
}

/** テキストを段落単位でチャンク分割（長文対応） */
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

// ---------------------------------------------------------------------------
// Claude API ラッパー（リトライ付き）
// ---------------------------------------------------------------------------

const client = new Anthropic();

async function callClaude(systemPrompt, userPrompt, maxTokens = 4096) {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await client.messages.create({
        model: MODEL,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      });
      return response.content[0].text;
    } catch (err) {
      if (attempt < MAX_RETRIES) {
        console.log(`    [!] API エラー、リトライ中... (${err.message})`);
        await sleep(2000);
      } else {
        throw err;
      }
    }
  }
}

/** Claude にJSON を返させてパースする */
async function callClaudeJSON(systemPrompt, userPrompt, maxTokens = 4096) {
  const raw = await callClaude(systemPrompt, userPrompt, maxTokens);
  // JSON ブロックを抽出（```json ... ``` またはそのまま）
  const jsonMatch = raw.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  const jsonStr = jsonMatch ? jsonMatch[1] : raw;
  try {
    return JSON.parse(jsonStr.trim());
  } catch (e) {
    // もう一度全体をパース試行
    const bracketStart = jsonStr.indexOf("{") !== -1 ? jsonStr.indexOf("{") : jsonStr.indexOf("[");
    if (bracketStart >= 0) {
      const sub = jsonStr.slice(bracketStart);
      return JSON.parse(sub);
    }
    throw new Error(`JSON パースエラー: ${e.message}\n応答: ${raw.slice(0, 500)}`);
  }
}

// ---------------------------------------------------------------------------
// Step 1: 青空文庫からテキストを取得
// ---------------------------------------------------------------------------

async function fetchAozoraText(cardUrl) {
  console.log("\n[Step 1] 青空文庫からテキストを取得中...");

  // カードページを取得
  const cardPageBuf = await fetchUrl(cardUrl);
  // 青空文庫は Shift_JIS が多いが、HTML版は UTF-8 のこともある
  // まず UTF-8 でデコードしてみる
  let cardPageHtml = cardPageBuf.toString("utf-8");

  // HTML テキストファイルのリンクを探す
  // 青空文庫のカードページには「いますぐXHTML版で読む」等のリンクがある
  // パターン: href="./files/XXXX_YYYYY.html" や ../files/...
  const htmlFilePatterns = [
    /href="(\.\/files\/[^"]+\.html)"/i,
    /href="(\.\.\/?files\/[^"]+\.html)"/i,
    /href="(files\/[^"]+\.html)"/i,
    /href="(https?:\/\/www\.aozora\.gr\.jp\/cards\/[^"]+\.html)"/i,
  ];

  let textFileUrl = null;

  for (const pattern of htmlFilePatterns) {
    const match = cardPageHtml.match(pattern);
    if (match) {
      textFileUrl = new URL(match[1], cardUrl).href;
      break;
    }
  }

  if (!textFileUrl) {
    // テキストファイル (.txt) を探す
    const txtMatch = cardPageHtml.match(/href="(\.?\/?files\/[^"]+\.txt)"/i);
    if (txtMatch) {
      textFileUrl = new URL(txtMatch[1], cardUrl).href;
    }
  }

  if (!textFileUrl) {
    throw new Error("テキストファイルのリンクが見つかりません。URLを確認してください。");
  }

  console.log(`  テキストURL: ${textFileUrl}`);

  // テキストファイルを取得
  const textBuf = await fetchUrl(textFileUrl);

  // エンコーディング検出: Shift_JIS の場合はデコード
  let textContent;
  const headerStr = textBuf.toString("utf-8", 0, Math.min(1000, textBuf.length));
  if (headerStr.includes("Shift_JIS") || headerStr.includes("shift_jis")) {
    // Node.js の TextDecoder で Shift_JIS デコード
    const decoder = new TextDecoder("shift_jis");
    textContent = decoder.decode(textBuf);
  } else if (headerStr.includes("EUC-JP") || headerStr.includes("euc-jp")) {
    const decoder = new TextDecoder("euc-jp");
    textContent = decoder.decode(textBuf);
  } else {
    textContent = textBuf.toString("utf-8");
  }

  // HTML の場合はタグ除去、テキストの場合はそのまま
  let plainText;
  if (textFileUrl.endsWith(".html")) {
    // 本文部分を抽出（<div class="main_text"> 〜 </div> の間が多い）
    const mainTextMatch = textContent.match(/<div[^>]*class="main_text"[^>]*>([\s\S]*?)<\/div>\s*<div/i);
    const bodyContent = mainTextMatch ? mainTextMatch[1] : textContent;
    plainText = htmlToText(bodyContent);
  } else {
    plainText = textContent;
  }

  // 青空文庫のヘッダー/フッターを除去
  // 「底本：」以降は注釈なので除去
  const teiMatch = plainText.indexOf("底本：");
  if (teiMatch > 0) {
    plainText = plainText.slice(0, teiMatch).trim();
  }
  // 冒頭の作品情報行（タイトル、著者名）を除去する可能性はあるが、
  // Claude にメタデータ抽出させるので残す

  console.log(`  取得文字数: ${plainText.length} 文字`);
  return plainText;
}

// ---------------------------------------------------------------------------
// Step 2: メタデータ抽出
// ---------------------------------------------------------------------------

async function extractMetadata(text) {
  console.log("\n[Step 2] メタデータを抽出中...");

  const snippet = text.slice(0, 800);
  const result = await callClaudeJSON(
    "あなたは日本文学の専門家です。与えられたテキストから書誌情報を正確に抽出してJSON形式で返してください。",
    `以下のテキストの冒頭部分から、作品のメタデータを抽出してください。
JSONのみを返してください（他のテキストは不要）。

出力形式:
{
  "title": "作品名",
  "author": "著者名",
  "year": 発表年（数値、不明なら0）
}

テキスト冒頭:
${snippet}`
  );

  const charCount = text.length;
  const readingTimeMin = Math.round(charCount / 600);

  console.log(`  タイトル: ${result.title}`);
  console.log(`  著者: ${result.author}`);
  console.log(`  発表年: ${result.year}`);
  console.log(`  文字数: ${charCount}, 読了時間: ${readingTimeMin}分`);

  return {
    title: result.title,
    author: result.author,
    year: result.year || 0,
    char_count: charCount,
    reading_time_min: readingTimeMin,
  };
}

// ---------------------------------------------------------------------------
// Step 3: セクション分割
// ---------------------------------------------------------------------------

async function splitIntoSections(text, title) {
  console.log("\n[Step 3] セクションに分割中...");

  // 長文の場合はチャンクに分けて要約を送る
  let prompt;
  if (text.length > 50000) {
    // 長いテキストは先頭・中間・末尾のサンプル + 全体の段落開始行を送る
    const lines = text.split("\n").filter((l) => l.trim());
    const sampleLines = lines.filter((_, i) => i < 30 || (i > lines.length / 2 - 5 && i < lines.length / 2 + 5) || i > lines.length - 15);
    const paragraphStarts = lines.filter((l) => l.trim().length > 10).map((l) => l.slice(0, 40));
    // 段落開始を100個まで
    const startsSample = paragraphStarts.length > 100
      ? paragraphStarts.filter((_, i) => i % Math.ceil(paragraphStarts.length / 100) === 0)
      : paragraphStarts;

    prompt = `「${title}」というテキスト（${text.length}文字）を自然な章・セクションに分割してください。

テキストのサンプル（先頭・中間・末尾）:
${sampleLines.join("\n")}

段落の開始行一覧（抜粋）:
${startsSample.join("\n")}

JSONのみを返してください:
{
  "sections": [
    { "title": "セクション名（漢字2-4文字が理想）", "start_text": "そのセクションが始まる最初の20文字" }
  ]
}

注意:
- 4〜8セクションに分割してください
- 各セクション名は短く印象的に（例: 激怒、暴君、約束、疾走、絶望、復活、友情）
- start_text はテキスト内の実際の文字列を正確に記載してください`;
  } else {
    prompt = `以下の「${title}」というテキストを自然な章・セクションに分割してください。

JSONのみを返してください:
{
  "sections": [
    { "title": "セクション名（漢字2-4文字が理想）", "start_text": "そのセクションが始まる最初の20文字" }
  ]
}

注意:
- 4〜8セクションに分割してください
- 各セクション名は短く印象的に（例: 激怒、暴君、約束、疾走、絶望、復活、友情）
- start_text はテキスト内の実際の文字列を正確に記載してください

テキスト:
${text}`;
  }

  const result = await callClaudeJSON(
    "あなたは日本文学の構造分析の専門家です。テキストの自然な区切りを見つけてください。",
    prompt,
    4096
  );

  // テキストを実際に分割する
  const sectionDefs = result.sections || [];
  const sections = [];

  for (let i = 0; i < sectionDefs.length; i++) {
    const def = sectionDefs[i];
    const startText = def.start_text;

    // テキスト内での位置を探す
    let startIdx = text.indexOf(startText);
    if (startIdx === -1) {
      // 部分一致で探す
      const partial = startText.slice(0, 10);
      startIdx = text.indexOf(partial);
    }
    if (startIdx === -1 && i === 0) {
      startIdx = 0; // 最初のセクションは先頭
    }
    if (startIdx === -1) {
      // 見つからない場合は均等分割のフォールバック
      startIdx = Math.floor((text.length / sectionDefs.length) * i);
    }

    // 次のセクション開始位置
    let endIdx = text.length;
    if (i + 1 < sectionDefs.length) {
      const nextStart = sectionDefs[i + 1].start_text;
      let nextIdx = text.indexOf(nextStart);
      if (nextIdx === -1) {
        const partial = nextStart.slice(0, 10);
        nextIdx = text.indexOf(partial);
      }
      if (nextIdx > startIdx) {
        endIdx = nextIdx;
      }
    }

    const sectionText = text.slice(startIdx, endIdx).trim();
    if (sectionText.length > 0) {
      sections.push({
        section_id: i + 1,
        title: def.title,
        original: sectionText,
        readable: sectionText, // 後で上書きする
        punchline_ids: [],
      });
    }
  }

  // セクションが取れなかった場合のフォールバック: 均等分割
  if (sections.length === 0) {
    console.log("  [!] セクション分割に失敗、均等分割にフォールバック");
    const chunkSize = Math.ceil(text.length / 5);
    for (let i = 0; i < 5; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, text.length);
      const sectionText = text.slice(start, end).trim();
      if (sectionText) {
        sections.push({
          section_id: i + 1,
          title: `第${i + 1}章`,
          original: sectionText,
          readable: sectionText,
          punchline_ids: [],
        });
      }
    }
  }

  console.log(`  ${sections.length} セクションに分割完了:`);
  for (const s of sections) {
    console.log(`    [${s.section_id}] ${s.title} (${s.original.length}文字)`);
  }

  return sections;
}

// ---------------------------------------------------------------------------
// Step 4: パンチライン抽出
// ---------------------------------------------------------------------------

async function extractPunchlines(sections, workId, metadata) {
  console.log("\n[Step 5] パンチラインを抽出中...");

  const charCount = sections.reduce((sum, s) => sum + (s.readable || s.original || "").length, 0);
  const LONG_WORK_THRESHOLD = 150000; // これ以上はチャンク分割＋2段階方式

  // PUNCHLINE_RULES.md の目安数に従う
  let targetCount;
  if (charCount <= 5000) targetCount = "3〜5";
  else if (charCount <= 20000) targetCount = "5〜8";
  else if (charCount <= 50000) targetCount = "8〜12";
  else if (charCount <= 100000) targetCount = "10〜15";
  else targetCount = "12〜16";

  console.log(`  文字数: ${charCount}字 → 目安: ${targetCount}個`);

  const systemPrompt = `あなたは「ひとふみ」のパンチライン選定AIです。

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

  // テキスト長に応じて通常方式 or 2段階方式を自動選択
  let rawPunchlines;
  if (charCount > LONG_WORK_THRESHOLD) {
    console.log(`  ⚡ 超長編のため2段階方式で抽出（閾値: ${LONG_WORK_THRESHOLD}字）`);
    rawPunchlines = await extractPunchlinesLongWork(sections, metadata, systemPrompt, targetCount);
  } else {
    rawPunchlines = await extractPunchlinesStandard(sections, metadata, systemPrompt, targetCount);
  }

  // readableテキスト全文（バリデーション用）
  const readableText = sections.map((s) => s.readable || s.original || "").join("\n\n");
  const normalizedReadable = readableText.replace(/\s+/g, "");

  // バリデーション + ID付与
  const allPunchlines = [];
  let punchlineCount = 0;
  for (const pl of rawPunchlines) {
    if (!pl.text || pl.text.length < 10) {
      console.log(`    ⚠ スキップ（短すぎ ${pl.text?.length || 0}字）: ${pl.text}`);
      continue;
    }
    if (pl.text.length > 60) {
      console.log(`    ⚠ スキップ（長すぎ ${pl.text.length}字）: ${pl.text.slice(0, 40)}...`);
      continue;
    }
    const normalizedText = pl.text.replace(/\s+/g, "");
    if (!normalizedReadable.includes(normalizedText)) {
      const partial = normalizedText.slice(0, Math.min(20, normalizedText.length));
      if (!normalizedReadable.includes(partial)) {
        console.log(`    ⚠ スキップ（テキスト内に不在）: ${pl.text.slice(0, 40)}...`);
        continue;
      }
    }

    punchlineCount++;
    const id = `${workId}-${String(punchlineCount).padStart(3, "0")}`;
    let sectionId = sections[0]?.section_id || "sec-01";
    for (const s of sections) {
      const sText = (s.readable || s.original || "").replace(/\s+/g, "");
      if (sText.includes(normalizedText) || sText.includes(normalizedText.slice(0, 20))) {
        sectionId = s.section_id;
        break;
      }
    }
    allPunchlines.push({
      id, text: pl.text, emotion: pl.emotion, situation: pl.situation,
      impact_type: pl.impact_type, position: pl.position,
      context_hint: pl.context_hint, section_id: sectionId,
      // 2段階方式では explanation/hook が既に含まれる
      ...(pl.explanation ? { explanation: pl.explanation } : {}),
      ...(pl.hook ? { hook: pl.hook } : {}),
    });

    const sec = sections.find((s) => s.section_id === sectionId);
    if (sec) sec.punchline_ids.push(id);

    console.log(`    ✅ ${id} | ${pl.text.length}字 | ${pl.position} | ${pl.text.slice(0, 40)}`);
  }

  console.log(`  合計 ${allPunchlines.length} 個のパンチラインを抽出`);
  return allPunchlines;
}

// --- 通常方式: 全文を1回のAPI呼び出しで処理 ---
async function extractPunchlinesStandard(sections, metadata, systemPrompt, targetCount) {
  const readableText = sections.map((s) => s.readable || s.original || "").join("\n\n");

  const userPrompt = `${metadata.author}『${metadata.title}』からパンチライン（ひとふみ）を${targetCount}個厳選してください。

### この作品について
- ジャンル: ${metadata.genre || '小説'}
- 時代: ${metadata.year}年
- あらすじ: ${metadata.one_line || metadata.summary || ''}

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

  const result = await callClaudeJSON(systemPrompt, userPrompt, 8192);
  return result.punchlines || [];
}

// --- 2段階方式: 超長編用。チャンク分割→候補抽出→最終選定 ---
async function extractPunchlinesLongWork(sections, metadata, systemPrompt, targetCount) {
  const CHUNK_MAX = 150000;

  // セクションをチャンクに分割
  const chunks = [];
  let currentText = "";
  let currentSections = [];
  for (const s of sections) {
    const sText = s.readable || s.original || "";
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

  // 第1段階: 各チャンクから候補を多めに抽出
  const allCandidates = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const partLabel = `（${i + 1}/${chunks.length}、${chunk.sections[0]}〜${chunk.sections[chunk.sections.length - 1]}）`;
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
      const result = await callClaudeJSON(systemPrompt, userPrompt, 4096);
      for (const pl of (result.punchlines || [])) {
        if (pl.text && pl.text.length >= 10 && pl.text.length <= 60) {
          allCandidates.push(pl);
        }
      }
      console.log(`      → ${(result.punchlines || []).length}個抽出、累計${allCandidates.length}個`);
    } catch (err) {
      console.error(`      ❌ チャンク${i + 1}エラー: ${err.message}`);
    }
    await sleep(RATE_LIMIT_MS);
  }

  if (allCandidates.length === 0) return [];

  // 第2段階: 全候補からベストを選定
  console.log(`    第2段階: ${allCandidates.length}候補から${targetCount}個を最終選定...`);

  const candidateList = allCandidates.map((c, i) =>
    `${i + 1}. [${c.position}] ${c.text} （${c.emotion}/${c.impact_type}）`
  ).join("\n");

  const selectSystemPrompt = `あなたは「ひとふみ」のパンチライン最終選定AIです。
候補リストから、最もインパクトのあるパンチラインを厳選してください。
文学的価値ではなく、**本を読まない10〜30代が立ち止まるかどうか**で判断してください。
多様性（感情・位置・タイプ）のバランスも考慮してください。`;

  const selectPrompt = `${metadata.author}『${metadata.title}』のパンチライン候補から、最終的に${targetCount}個を選んでください。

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
    const selectResult = await callClaudeJSON(selectSystemPrompt, selectPrompt, 4096);
    const finalPunchlines = [];
    for (const sel of (selectResult.selected || [])) {
      const idx = sel.index - 1;
      if (idx < 0 || idx >= allCandidates.length) continue;
      const c = allCandidates[idx];
      finalPunchlines.push({
        text: c.text, emotion: c.emotion, situation: c.situation,
        impact_type: c.impact_type, position: c.position,
        context_hint: c.context_hint,
        explanation: sel.explanation, hook: sel.hook,
      });
    }
    return finalPunchlines;
  } catch (err) {
    console.error(`    ❌ 最終選定エラー: ${err.message}`);
    // フォールバック: 候補から先頭をそのまま返す
    return allCandidates.slice(0, 12);
  }
}

// ---------------------------------------------------------------------------
// Step 5: 解説・フック生成
// ---------------------------------------------------------------------------

async function generateExplanationsAndHooks(punchlines, metadata) {
  console.log("\n[Step 6] 解説・フックを生成中...");

  for (const pl of punchlines) {
    console.log(`  ${pl.id}: ${pl.text.slice(0, 20)}...`);

    const result = await callClaudeJSON(
      "あなたは日本文学を若者に広めるエキスパートです。カジュアルで魅力的な文章を書いてください。",
      `以下のパンチラインについて、本を読まない若者向けにカジュアルで魅力的な解説（2〜3文）と、続きが気になるフック文（1文）を書いてください。

作品: 「${metadata.title}」（${metadata.author}、${metadata.year}年）
パンチライン: 「${pl.text}」
場面: ${pl.context_hint}

JSONのみを返してください:
{
  "explanation": "解説文（2〜3文、カジュアルに）",
  "hook": "フック文（1文、続きが気になる文）"
}`,
      2048
    );

    pl.explanation = result.explanation;
    pl.hook = result.hook;

    // グラデーション: 感情に基づいてパレットから選択
    pl.gradient = GRADIENT_PALETTE[pl.emotion] || GRADIENT_PALETTE.default;

    await sleep(RATE_LIMIT_MS);
  }

  console.log("  解説・フック生成完了");
}

// ---------------------------------------------------------------------------
// Step 6: 読みやすい版生成
// ---------------------------------------------------------------------------

// ジャンル・時代に応じたreadable生成プロンプトを返す
// --genre オプションで明示指定可能。省略時は年代・タイトルから自動判定。
function getReadableSystemPrompt(metadata) {
  const year = metadata.year || 0;
  const title = metadata.title || "";
  const author = metadata.author || "";
  const genre = metadata.genre || null; // CLIから渡される

  // --- 共通システムプロンプト ---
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

  // --- ジャンル固有の追加プロンプト ---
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

  // ジャンルを決定
  let detectedGenre = genre || null;

  if (!detectedGenre) {
    // 自動判定: タイトル・著者・年代から推定
    // 古典の現代語訳
    if (author.includes("訳）") || author.includes("訳)") ||
        title.includes("源氏物語") || title.includes("方丈記") || title.includes("枕草子") ||
        title.includes("徒然草") || title.includes("平家物語") || title.includes("万葉集")) {
      detectedGenre = "classic";
    }
    // 詩・韻文
    else if (title.includes("詩") || title.includes("歌") || title.includes("ニモマケズ") ||
        title.includes("句集") || title.includes("短歌")) {
      detectedGenre = "poetry";
    }
    // 翻訳文学
    else if (title.includes("罪と罰") || title.includes("変身") || title.includes("ファウスト") ||
        title.includes("森の生活") || title.includes("パスカル") ||
        author.includes("訳")) {
      detectedGenre = "translation";
    }
    // 明治・大正の文学（〜1926年）
    else if (year > 0 && year <= 1926) {
      detectedGenre = "meiji";
    }
    // デフォルト: 現代文学
    else {
      detectedGenre = "modern";
    }
  }

  const genreAddition = GENRE_ADDITIONS[detectedGenre] || GENRE_ADDITIONS.modern;
  return COMMON_SYSTEM_PROMPT + "\n" + genreAddition;
}

async function generateReadableVersions(sections, title, metadata) {
  console.log("\n[Step 4] 読みやすい版を生成中...");
  const systemPrompt = getReadableSystemPrompt(metadata);
  // プロンプトタイプを判定してログ表示
  const promptLabel = metadata.genre ? metadata.genre :
    (metadata.author?.includes("訳") ? "classic" :
     metadata.year <= 1926 ? "meiji" : "modern");
  console.log(`  プロンプトタイプ: ${promptLabel}`);

  for (const section of sections) {
    const original = section.original;

    if (original.length > 6000) {
      // チャンク分割して処理
      console.log(`  ${section.title} (${original.length}文字, チャンク処理)...`);
      const chunks = splitIntoChunks(original, 5000);
      let readable = "";
      for (let c = 0; c < chunks.length; c++) {
        console.log(`    チャンク ${c + 1}/${chunks.length}...`);
        const result = await callClaude(
          systemPrompt,
          `以下は「${title}」の「${section.title}」セクションの原文です。読みやすい現代語版にリライトしてください。\n\n${chunks[c]}`,
          8192
        );
        readable += (readable ? "\n\n" : "") + result;
        await sleep(RATE_LIMIT_MS);
      }
      section.readable = readable;
    } else {
      console.log(`  ${section.title} (${original.length}文字)...`);
      section.readable = await callClaude(
        systemPrompt,
        `以下は「${title}」の「${section.title}」セクションの原文です。読みやすい現代語版にリライトしてください。\n\n${original}`,
        8192
      );
      await sleep(RATE_LIMIT_MS);
    }

    console.log(`    -> ${section.readable.length}文字`);
  }

  console.log("  読みやすい版生成完了");
}

// ---------------------------------------------------------------------------
// Step 7: サマリー・キャッチコピー生成
// ---------------------------------------------------------------------------

async function generateSummary(sections, metadata) {
  console.log("\n[Step 7] サマリー・キャッチコピーを生成中...");

  // 各セクションのタイトルと冒頭を送る
  const sectionOverview = sections.map((s) =>
    `[${s.title}] ${s.original.slice(0, 200)}`
  ).join("\n\n");

  const result = await callClaudeJSON(
    "あなたは日本文学を若者に紹介するコピーライターです。",
    `以下は「${metadata.title}」（${metadata.author}）の各セクションの概要です。

${sectionOverview}

この作品について以下を生成してください。JSONのみを返してください:
{
  "one_line": "短いキャッチコピー（15文字以内、若者向け）",
  "summary": "あらすじと魅力（3〜4文、若者向けカジュアル語、ネタバレ控えめ）"
}`,
    2048
  );

  console.log(`  one_line: ${result.one_line}`);
  console.log(`  summary: ${result.summary.slice(0, 60)}...`);

  return {
    one_line: result.one_line,
    summary: result.summary,
  };
}

// ---------------------------------------------------------------------------
// Step 8: グラデーション割当
// ---------------------------------------------------------------------------

function assignWorkGradient(punchlines) {
  console.log("\n[Step 8] グラデーションを割当中...");

  // 最も多い感情に基づいて作品全体のグラデーションを決定
  const emotionCounts = {};
  for (const pl of punchlines) {
    emotionCounts[pl.emotion] = (emotionCounts[pl.emotion] || 0) + 1;
  }

  let dominantEmotion = "default";
  let maxCount = 0;
  for (const [emotion, count] of Object.entries(emotionCounts)) {
    if (count > maxCount) {
      maxCount = count;
      dominantEmotion = emotion;
    }
  }

  const gradient = GRADIENT_PALETTE[dominantEmotion] || GRADIENT_PALETTE.default;
  console.log(`  主要感情: ${dominantEmotion} -> ${gradient.join(" → ")}`);
  return gradient;
}

// ---------------------------------------------------------------------------
// Step 9: JSON 書き出し
// ---------------------------------------------------------------------------

function writeWorkJSON(workId, metadata, sections, punchlines, summary, gradient) {
  console.log("\n[Step 9] JSON を書き出し中...");

  // パンチラインの最終整形（section_id を除去）
  const finalPunchlines = punchlines.map((pl) => ({
    id: pl.id,
    text: pl.text,
    emotion: pl.emotion,
    situation: pl.situation,
    impact_type: pl.impact_type,
    position: pl.position,
    context_hint: pl.context_hint,
    explanation: pl.explanation,
    hook: pl.hook,
    gradient: pl.gradient,
  }));

  const work = {
    work_id: workId,
    title: metadata.title,
    author: metadata.author,
    year: metadata.year,
    reading_time_min: metadata.reading_time_min,
    char_count: metadata.char_count,
    one_line: summary.one_line,
    summary: summary.summary,
    gradient,
    punchlines: finalPunchlines,
    sections,
  };

  const outputPath = join(WORKS_DIR, `${workId}.json`);
  writeFileSync(outputPath, JSON.stringify(work, null, 2), "utf-8");
  console.log(`  出力: ${outputPath}`);

  return outputPath;
}

// ---------------------------------------------------------------------------
// メイン
// ---------------------------------------------------------------------------

async function main() {
  const { url, id: workId, genre, readable: readablePath } = parseArgs();

  console.log("=".repeat(60));
  console.log(" ひとふみ - 作品追加パイプライン");
  console.log("=".repeat(60));
  console.log(`  URL:     ${url}`);
  console.log(`  Work ID: ${workId}`);
  if (genre) console.log(`  Genre:   ${genre}`);
  if (readablePath) console.log(`  Readable: ${readablePath} (手動提供)`);
  console.log("=".repeat(60));

  // 既存チェック
  const outputPath = join(WORKS_DIR, `${workId}.json`);
  if (existsSync(outputPath)) {
    console.log(`\n[!] ${outputPath} は既に存在します。上書きします。`);
  }

  // Step 1: テキスト取得
  const fullText = await fetchAozoraText(url);

  // 原文テキストを保存
  const originalPath = join(WORKS_DIR, `${workId}_original.txt`);
  writeFileSync(originalPath, fullText, "utf-8");
  console.log(`  原文保存: ${originalPath}`);

  await sleep(RATE_LIMIT_MS);

  // Step 2: メタデータ抽出
  const metadata = await extractMetadata(fullText);
  if (genre) metadata.genre = genre; // CLIで指定されたジャンルをmetadataに付与
  await sleep(RATE_LIMIT_MS);

  // Step 3: セクション分割
  const sections = await splitIntoSections(fullText, metadata.title);
  await sleep(RATE_LIMIT_MS);

  // Step 4: 読みやすい版生成（パンチライン抽出より先に実行）
  if (readablePath) {
    // 手動提供のreadableを適用
    console.log("\n[Step 4] 手動作成のreadableテキストを適用中...");
    const readableText = readFileSync(readablePath, "utf-8");
    // 「---」行でセクション区切り
    const readableParts = readableText.split(/\n---\n/).map((s) => s.trim()).filter(Boolean);

    if (readableParts.length === 1) {
      if (sections.length === 1) {
        sections[0].readable = readableParts[0];
        console.log(`  ${sections[0].title}: ${readableParts[0].length}文字`);
      } else {
        console.log(`  [注意] セクション${sections.length}個に対しreadable区切りなし。全体を最初のセクションに割当。`);
        sections[0].readable = readableParts[0];
        console.log(`  ${sections[0].title}: ${readableParts[0].length}文字`);
        for (let i = 1; i < sections.length; i++) {
          if (!sections[i].readable) sections[i].readable = sections[i].original;
          console.log(`  ${sections[i].title}: original使用 (${sections[i].original.length}文字)`);
        }
      }
    } else {
      for (let i = 0; i < sections.length; i++) {
        if (i < readableParts.length) {
          sections[i].readable = readableParts[i];
          console.log(`  ${sections[i].title}: ${readableParts[i].length}文字`);
        } else {
          sections[i].readable = sections[i].original;
          console.log(`  ${sections[i].title}: readableなし → original使用 (${sections[i].original.length}文字)`);
        }
      }
      if (readableParts.length > sections.length) {
        console.log(`  [注意] readableの区切り数(${readableParts.length})がセクション数(${sections.length})より多いです。余りは無視されます。`);
      }
    }
    console.log("  手動readableの適用完了");
  } else {
    // APIで自動生成
    await generateReadableVersions(sections, metadata.title, metadata);

    // readable品質チェック（API生成時のみ）
    console.log("\n  [品質チェック] readable を検証中...");
    let needsRegeneration = false;
    for (const section of sections) {
      const orig = (section.original || "").replace(/\s+/g, "");
      const read = (section.readable || "").replace(/\s+/g, "");

      // originalと同一
      if (read === orig) {
        console.log(`  ❌ ${section.title}: readableがoriginalと同一（未生成の疑い）`);
        needsRegeneration = true;
        continue;
      }

      // 差異5%未満
      const shorter = Math.min(orig.length, read.length);
      const longer = Math.max(orig.length, read.length);
      if (shorter > 0 && longer > 0) {
        let same = 0;
        for (let i = 0; i < shorter; i++) {
          if (orig[i] === read[i]) same++;
        }
        const similarity = same / longer;
        if (similarity > 0.95) {
          console.log(`  ⚠ ${section.title}: readableとoriginalの差異が${((1 - similarity) * 100).toFixed(1)}%（5%未満）`);
          needsRegeneration = true;
          continue;
        }
      }

      // 文字数が80%未満
      if (orig.length > 0 && read.length < orig.length * 0.8) {
        console.log(`  ⚠ ${section.title}: readable文字数がoriginalの${((read.length / orig.length) * 100).toFixed(0)}%（80%未満、欠落の疑い）`);
        needsRegeneration = true;
        continue;
      }

      // ルビの存在チェック（中学生が読めない漢字にルビがあるか）
      const rubyCount = (section.readable.match(/（[ぁ-ん]+）/g) || []).length;
      if (section.readable.length > 500 && rubyCount === 0) {
        console.log(`  ⚠ ${section.title}: ルビが1つもありません（中学生が読めない漢字にルビが必要）`);
        needsRegeneration = true;
        continue;
      }

      console.log(`  ✅ ${section.title}: OK (${section.readable.length}文字, ルビ${rubyCount}個, original比${orig.length > 0 ? ((read.length / orig.length) * 100).toFixed(0) : "-"}%)`);
    }

    if (needsRegeneration) {
      console.log("\n  ⚠ 品質基準を満たさないセクションがあります。再生成します...");
      for (const section of sections) {
        const orig = (section.original || "").replace(/\s+/g, "");
        const read = (section.readable || "").replace(/\s+/g, "");
        const isSame = read === orig;
        const shorter = Math.min(orig.length, read.length);
        const longer = Math.max(orig.length, read.length);
        let tooSimilar = false;
        if (shorter > 0 && longer > 0) {
          let same = 0;
          for (let i = 0; i < shorter; i++) { if (orig[i] === read[i]) same++; }
          tooSimilar = same / longer > 0.95;
        }
        const tooShort = orig.length > 0 && read.length < orig.length * 0.8;

        if (isSame || tooSimilar || tooShort) {
          console.log(`  再生成: ${section.title}...`);
          const systemPrompt = getReadableSystemPrompt(metadata);
          if (section.original.length > 6000) {
            const chunks = splitIntoChunks(section.original, 5000);
            let readable = "";
            for (let c = 0; c < chunks.length; c++) {
              const result = await callClaude(systemPrompt, `以下は「${metadata.title}」の「${section.title}」セクションの原文です。読みやすい現代語版にリライトしてください。\n\n${chunks[c]}`, 8192);
              readable += (readable ? "\n\n" : "") + result;
              await sleep(RATE_LIMIT_MS);
            }
            section.readable = readable;
          } else {
            section.readable = await callClaude(systemPrompt, `以下は「${metadata.title}」の「${section.title}」セクションの原文です。読みやすい現代語版にリライトしてください。\n\n${section.original}`, 8192);
            await sleep(RATE_LIMIT_MS);
          }
          console.log(`    -> ${section.readable.length}文字`);
        }
      }
    }
  }
  await sleep(RATE_LIMIT_MS);

  // Step 5: パンチライン抽出（readableテキストから引用するため、readable適用後に実行）
  const punchlines = await extractPunchlines(sections, workId, metadata);
  await sleep(RATE_LIMIT_MS);

  // Step 6: 解説・フック生成
  await generateExplanationsAndHooks(punchlines, metadata);
  await sleep(RATE_LIMIT_MS);

  // Step 7: サマリー生成
  const summary = await generateSummary(sections, metadata);
  await sleep(RATE_LIMIT_MS);

  // Step 8: グラデーション
  const gradient = assignWorkGradient(punchlines);

  // Step 9: JSON 書き出し
  const resultPath = writeWorkJSON(workId, metadata, sections, punchlines, summary, gradient);

  // 完了メッセージ
  console.log("\n" + "=".repeat(60));
  console.log(" 完了!");
  console.log("=".repeat(60));
  console.log(`\n出力ファイル: ${resultPath}`);
  console.log(`\n次のステップ: src/lib/data.ts に以下を追加してください:\n`);
  console.log(`  import ${workId}Data from "@/data/works/${workId}.json";`);
  console.log(`\n  works 配列に追加:`);
  console.log(`  ${workId}Data as Work,`);
  console.log(`\n  generate-readable.mjs の WORK_FILES にも追加:`);
  console.log(`  "${workId}.json",`);
}

main().catch((err) => {
  console.error(`\n[ERROR] ${err.message}`);
  if (err.stack) console.error(err.stack);
  process.exit(1);
});
