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
const MODEL = "claude-haiku-4-5-20251001";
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
  const parsed = { url: null, id: null };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--url" && args[i + 1]) {
      parsed.url = args[++i];
    } else if (args[i] === "--id" && args[i + 1]) {
      parsed.id = args[++i];
    }
  }

  if (!parsed.url || !parsed.id) {
    console.error("使い方: ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs --url <青空文庫カードURL> --id <work_id>");
    console.error("例:     node scripts/add-work.mjs --url \"https://www.aozora.gr.jp/cards/000035/card270.html\" --id fugaku");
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

async function extractPunchlines(sections, workId) {
  console.log("\n[Step 4] パンチラインを抽出中...");

  const allPunchlines = [];
  let punchlineCount = 0;

  for (const section of sections) {
    console.log(`  ${section.title}...`);

    const result = await callClaudeJSON(
      "あなたは日本文学の感動ポイントを見抜く専門家です。若者の心に響く一文を見つけてください。",
      `この文章から、若者の心に刺さる印象的な一文（パンチライン）を1〜2個抽出してください。

JSONのみを返してください:
{
  "punchlines": [
    {
      "text": "原文からの正確な引用（改行は\\nで表現）",
      "emotion": "感情（例: 怒り, 決意, 孤独, 切なさ, 希望, 悲しみ, 喜び, 恐怖）",
      "situation": "〜のとき（例: 怒りを感じた日に, 誰かを信じたいとき）",
      "impact_type": "共感 or 驚き or 問い のいずれか",
      "position": "冒頭 or 序盤 or 中盤 or 終盤 or ラスト のいずれか",
      "context_hint": "この一文が登場する場面の短い説明"
    }
  ]
}

セクション「${section.title}」の本文:
${section.original.slice(0, 8000)}`,
      4096
    );

    const punchlines = result.punchlines || [];
    for (const pl of punchlines) {
      punchlineCount++;
      const id = `${workId}-${String(punchlineCount).padStart(3, "0")}`;
      allPunchlines.push({
        id,
        text: pl.text,
        emotion: pl.emotion,
        situation: pl.situation,
        impact_type: pl.impact_type,
        position: pl.position,
        context_hint: pl.context_hint,
        section_id: section.section_id,
        // explanation, hook, gradient は後のステップで追加
      });
      section.punchline_ids.push(id);
    }

    console.log(`    -> ${punchlines.length} 個抽出`);
    await sleep(RATE_LIMIT_MS);
  }

  console.log(`  合計 ${allPunchlines.length} 個のパンチラインを抽出`);
  return allPunchlines;
}

// ---------------------------------------------------------------------------
// Step 5: 解説・フック生成
// ---------------------------------------------------------------------------

async function generateExplanationsAndHooks(punchlines, metadata) {
  console.log("\n[Step 5] 解説・フックを生成中...");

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

const READABLE_SYSTEM = `あなたは日本文学のリライト専門家です。青空文庫の古典文学作品を、10代〜20代の若者が読みやすい現代日本語にリライトしてください。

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

async function generateReadableVersions(sections, title) {
  console.log("\n[Step 6] 読みやすい版を生成中...");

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
          READABLE_SYSTEM,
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
        READABLE_SYSTEM,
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
  const { url, id: workId } = parseArgs();

  console.log("=".repeat(60));
  console.log(" ひとふみ - 作品追加パイプライン");
  console.log("=".repeat(60));
  console.log(`  URL:     ${url}`);
  console.log(`  Work ID: ${workId}`);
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
  await sleep(RATE_LIMIT_MS);

  // Step 3: セクション分割
  const sections = await splitIntoSections(fullText, metadata.title);
  await sleep(RATE_LIMIT_MS);

  // Step 4: パンチライン抽出
  const punchlines = await extractPunchlines(sections, workId);
  await sleep(RATE_LIMIT_MS);

  // Step 5: 解説・フック生成
  await generateExplanationsAndHooks(punchlines, metadata);
  await sleep(RATE_LIMIT_MS);

  // Step 6: 読みやすい版生成
  await generateReadableVersions(sections, metadata.title);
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
