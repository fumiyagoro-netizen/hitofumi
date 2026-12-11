#!/usr/bin/env node
/**
 * readable再生成バッチ2: 芥川・太宰・夏目（未処理分）+ 8000字以内短編 + 福翁自伝
 * Claude Sonnet APIで強制上書き。
 *
 * 使い方: ANTHROPIC_API_KEY=sk-... node scripts/regenerate-readable-batch2.mjs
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

// ジャンル・時代別プロンプト
const PROMPTS = {
  meiji: `あなたは日本文学のリライト専門家です。明治・大正時代の文学作品を、現代の若者が読みやすい日本語にリライトしてください。

ルール：
- 文語体・古語を自然な現代語に変換する（「〜ぬ」→「〜ない」、「〜たり」→「〜した」、「〜なり」→「〜である」等）
- 旧仮名遣い→現代仮名遣い（ゐ→い、ゑ→え、をり→おり）
- 旧字体→新字体（處→処、國→国、學→学）
- 難読漢字にはふりがなを（）で付ける
- 古い語彙は現代語に言い換え（「筆を執る」→「ペンを取る」等）
- 一文が長すぎる場合は適度に分割する
- 段落構成はそのまま維持する
- 会話文の「」はそのまま残す
- 作者の文体の雰囲気やリズム感はできる限り残す
- 時代背景を示す用語（藩、奉行所等）はそのまま残す
- 意味を変えない、内容を省略しない
- 青空文庫の注記（［＃...］）は除去
- 改行・空行の構造を維持する
- リライト結果のテキストのみを出力する（説明や注釈は不要）`,

  modern: `あなたは日本文学のリライト専門家です。文学作品を、10代〜20代の若者が読みやすい現代日本語にリライトしてください。

ルール：
- 文語的表現を自然な現代語に変換する
- 難読漢字にはふりがなを（）で付ける
- 一文が長すぎる場合は適度に分割する
- 段落構成はそのまま維持する
- 会話文の「」はそのまま残す
- 作者の文体の雰囲気やリズム感はできる限り残す
- 意味を変えない、内容を省略しない
- ルビ表記の「（かな）」が既にある場合はそのまま残す
- 改行・空行の構造を維持する
- リライト結果のテキストのみを出力する（説明や注釈は不要）`,

  poetry: `あなたは日本文学のリライト専門家です。詩・韻文作品を、現代の若者が読みやすい日本語にリライトしてください。

ルール：
- 詩のリズム・韻律・改行構造は最大限保持する
- 旧仮名遣い→現代仮名遣い（ゐ→い、ゑ→え）
- 旧字体→新字体
- 難読語には言い換えまたはふりがなを（）で付ける
- 詩的な表現や比喩は極力そのまま残す
- 作者の独特なリズム感・言葉遣いの個性を尊重する
- 意味を変えない、内容を省略しない
- 改行・空行の構造を維持する
- リライト結果のテキストのみを出力する（説明や注釈は不要）`,

  essay: `あなたは日本文学のリライト専門家です。随筆・評論作品を、現代の若者が読みやすい日本語にリライトしてください。

ルール：
- 論理構造・議論の展開を明確に保つ
- 文語体・古語を自然な現代語に変換する
- 難読漢字にはふりがなを（）で付ける
- 専門用語は初出時に簡潔な説明を括弧で付ける
- 著者の論旨・主張は正確に保持する
- 一文が長すぎる場合は適度に分割する
- 段落構成はそのまま維持する
- 引用文はそのまま残す
- 作者の語り口の個性（皮肉、ユーモア等）はできる限り残す
- 意味を変えない、内容を省略しない
- 改行・空行の構造を維持する
- リライト結果のテキストのみを出力する（説明や注釈は不要）`,
};

// 短い作品から順に処理（長編は最後）
const WORK_FILES = [
  // 芥川（未再生成分）
  { file: "sarukani.json", prompt: "meiji" },     // 猿蟹合戦 2247字
  { file: "mikan.json", prompt: "meiji" },         // 蜜柑 3157字
  { file: "majutsu.json", prompt: "meiji" },       // 魔術 3121字
  { file: "sennin.json", prompt: "meiji" },        // 仙人 3325字
  { file: "torokko.json", prompt: "meiji" },       // トロッコ 4358字
  { file: "momotaro.json", prompt: "meiji" },      // 桃太郎 4544字
  { file: "aruahou.json", prompt: "modern" },      // 或阿呆の一生 6306字
  { file: "hana.json", prompt: "meiji" },          // 鼻 6577字
  { file: "toshishun.json", prompt: "meiji" },     // 杜子春 9213字

  // 太宰（未再生成分）
  { file: "matsu.json", prompt: "modern" },        // 待つ 2076字 (※10作品で生成済みだが太宰なので上書き)
  { file: "asa.json", prompt: "modern" },          // 朝 3139字
  { file: "gyofukuki.json", prompt: "modern" },    // 魚服記 4976字
  { file: "hazakura.json", prompt: "modern" },     // 葉桜と魔笛 6185字
  { file: "ougonfukei.json", prompt: "modern" },   // 黄金風景 7929字
  { file: "chikukendan.json", prompt: "modern" },  // 畜犬談 9525字
  { file: "fugaku.json", prompt: "modern" },       // 富嶽百景 15642字
  { file: "viyonnot.json", prompt: "modern" },     // ヴィヨンの妻 21178字
  { file: "joseito.json", prompt: "modern" },      // 女生徒 31749字

  // 短編（8000字以内、上記以外）
  { file: "amenimo.json", prompt: "poetry" },      // 雨ニモマケズ 372字
  { file: "leonardo.json", prompt: "meiji" },      // レオナルド・ダ・ヴインチの手記 944字
  { file: "tono.json", prompt: "meiji" },          // 遠野物語 2268字
  { file: "cement.json", prompt: "meiji" },        // セメント樽の中の手紙 2598字
  { file: "saigono.json", prompt: "meiji" },       // 最後の一句 2705字
  { file: "nomin.json", prompt: "poetry" },        // 農民芸術概論綱要 2929字
  { file: "hae.json", prompt: "meiji" },           // 蠅 2977字
  { file: "pascal.json", prompt: "modern" },       // パスカルの言葉 3114字
  { file: "denden.json", prompt: "modern" },       // でんでんむしのかなしみ 3623字
  { file: "tebukuro.json", prompt: "modern" },     // 手袋を買いに 3543字
  { file: "kagaku.json", prompt: "modern" },       // 科学者とあたま 3875字
  { file: "gongitsune.json", prompt: "modern" },   // ごんぎつね 4873字
  { file: "yodaka.json", prompt: "modern" },       // よだかの星 4952字
  { file: "ushitsubaki.json", prompt: "modern" },  // 牛をつないだ椿の木 4970字
  { file: "chumonno.json", prompt: "meiji" },      // 注文の多い料理店 5546字
  { file: "meijinden.json", prompt: "modern" },    // 名人伝 5789字
  { file: "shisei.json", prompt: "meiji" },        // 刺青 5795字
  { file: "chiisaki.json", prompt: "meiji" },      // 小さき者へ 6345字
  { file: "budou.json", prompt: "meiji" },         // 一房の葡萄 6397字
  { file: "yamanashi.json", prompt: "meiji" },     // やまなし 6271字
  { file: "sangetsuki.json", prompt: "modern" },   // 山月記 6795字
  { file: "daraku.json", prompt: "essay" },        // 堕落論 7862字
  { file: "gekashitsu.json", prompt: "meiji" },    // 外科室 7683字

  // 夏目（未再生成分）
  { file: "yumejuya.json", prompt: "meiji" },      // 夢十夜 19625字
  { file: "kojin.json", prompt: "essay" },         // 私の個人主義 23579字
  { file: "kusamakura.json", prompt: "meiji" },    // 草枕 106912字
  { file: "sanshiro.json", prompt: "meiji" },      // 三四郎 271823字

  // 福翁自伝
  { file: "fukuo.json", prompt: "meiji" },         // 福翁自伝 210187字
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
  const systemPrompt = PROMPTS[prompt];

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
        try {
          const result = await generateReadable(chunks[c], title, section.title, systemPrompt);
          readable += (readable ? "\n\n" : "") + result;
        } catch (e) {
          console.log(`    ERROR: ${e.message}, retrying...`);
          await sleep(5000);
          const result = await generateReadable(chunks[c], title, section.title, systemPrompt);
          readable += (readable ? "\n\n" : "") + result;
        }
        await sleep(500);
      }
      section.readable = readable;
    } else {
      console.log(`  ⏳ ${section.title} (${original.length}文字)...`);
      try {
        section.readable = await generateReadable(original, title, section.title, systemPrompt);
      } catch (e) {
        console.log(`    ERROR: ${e.message}, retrying...`);
        await sleep(5000);
        section.readable = await generateReadable(original, title, section.title, systemPrompt);
      }
      await sleep(500);
    }

    console.log(`    -> ${section.readable.length}文字`);

    // Save after each section
    // readable が変わると一文の入るセクションも変わりうるので、一覧を本文に合わせる
    syncPunchlineIds(data);
    writeFileSync(filepath, JSON.stringify(data, null, 2), "utf-8");
  }

  console.log(`✅ ${title} complete`);
}

async function main() {
  console.log("🚀 readable再生成バッチ2を開始します（Claude Sonnet API）...");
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
