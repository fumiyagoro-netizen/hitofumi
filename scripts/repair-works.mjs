#!/usr/bin/env node
/**
 * 品質点検の結果（verdicts）をもとに、既存作品のあらすじ・ひとふみを Claude API で直すスクリプト。
 *
 * regenerate-all-punchlines.mjs との違い:
 *   - 作品全体を作り直さない。点検で問題とされた所だけを直す。
 *   - ひとふみの ID を保つ。良い一文の ID はそのまま。差し替えた一文には新しい番号を振り、
 *     古い ID は欠番にする（/punchline/<古いID> は同じ作品の先頭のひとふみへリダイレクトされる）。
 *     ID が別の一文を指すようにはしない。
 *   - 本文全体（readable 全文）を1回のリクエストで渡す（1Mコンテキスト）。超長編の2段階方式は使わない。
 *   - 引用は本文と完全一致（空白だけの差は可）、かつ文の切れ目で始まり文の切れ目で終わるものだけを採用する。
 *
 * 1作品あたりの手順:
 *   1. summary / one_line: 点検で wrong / minor のものを、本文全体から作り直す（PROTECT_SUMMARY は対象外）
 *   2. ひとふみ:
 *      a. 引用が不正確なもの（文の途中で切れている・語句が違う・本文にない）は、本来の一文を本文から正確に引き直す。
 *         60字以内の完結した一文にならなければ差し替え扱い。
 *      b. selection=replace のもの、および目安数に足りない分は、新しい一文を選ぶ（新しい ID）
 *      c. 残す一文で explanation / hook / context_hint / situation / emotion に問題があるものは、その欄を書き直す
 *      d. position は本文中の実際の位置から計算し直す（冒頭・ラストは各1個まで）
 *
 * Usage:
 *   node --env-file=<.env.local のパス> scripts/repair-works.mjs --verdicts <verdictsフォルダ> [--only id1,id2] [--dry-run] [--concurrency 3]
 *
 *   --skip:    除外する作品ID（カンマ区切り）。本文が壊れている作品は、本文を直すまで除外する
 *   --limited: 一文には触らず、あらすじと付いている文だけ直す作品ID（本文に読み仮名が混ざっている作品など）
 *   --dry-run: 作品ファイルは書き換えず、変更案を --out のフォルダに書き出す
 *   --out:     変更案・ログの書き出し先（既定: ./repair-out）
 *
 *   node scripts/repair-works.mjs --check-quotes                    # 全作品の引用照合だけ（API なし）
 *   node scripts/repair-works.mjs --fix-positions --only id1,id2    # position を本文の位置から付け直す（API なし）
 */

import Anthropic from "@anthropic-ai/sdk";
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "fs";
import { dropRubyMarks } from "./lib/ruby-marks.mjs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { syncPunchlineIds } from "./lib/punchline-sections.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKS_DIR = join(__dirname, "../src/data/works");
const MODEL = "claude-opus-5-5";
// ユーザー本人が書いたあらすじ。作り直さない。
const PROTECT_SUMMARY = new Set(["kagi"]);

const GRADIENT_PALETTE = {
  怒り: ["#E17055", "#D63031"], 決意: ["#0984E3", "#0652DD"], 孤独: ["#2D3436", "#535C68"],
  切なさ: ["#E84393", "#B53471"], 希望: ["#00B894", "#009432"], 悲しみ: ["#636E72", "#2D3436"],
  喜び: ["#FDCB6E", "#F39C12"], 恐怖: ["#6C5CE7", "#4834D4"], 驚き: ["#FD79A8", "#E84393"],
  共感: ["#74B9FF", "#0984E3"], 問い: ["#A29BFE", "#6C5CE7"], 哲学: ["#DFE6E9", "#636E72"],
  皮肉: ["#FFEAA7", "#FDCB6E"], 郷愁: ["#FAB1A0", "#E17055"], 静寂: ["#B2BEC3", "#636E72"],
  恋慕: ["#E84393", "#B53471"], 哀愁: ["#636E72", "#2D3436"], 緊張: ["#6C5CE7", "#4834D4"],
  覚悟: ["#0984E3", "#0652DD"], 慈愛: ["#00B894", "#009432"], 嫉妬: ["#E17055", "#D63031"],
  無常: ["#B2BEC3", "#636E72"], 好奇心: ["#FDCB6E", "#F39C12"], 狂気: ["#6C5CE7", "#4834D4"],
  ユーモア: ["#FFEAA7", "#FDCB6E"], 諦念: ["#636E72", "#2D3436"], 畏怖: ["#6C5CE7", "#4834D4"],
  default: ["#74B9FF", "#0984E3"],
};
const EMOTIONS = Object.keys(GRADIENT_PALETTE).filter((k) => k !== "default");

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
function arg(name, def = null) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
}
const VERDICTS_DIR = arg("--verdicts");
const ONLY = arg("--only") ? new Set(arg("--only").split(",")) : null;
// 本文そのものが壊れている作品（別作品の本文が入っている、途中で切れている等）。本文を直すまで触らない
const SKIP = new Set((arg("--skip") || "").split(",").filter(Boolean));
// 本文に読み仮名が混ざって字が崩れている作品。一文の差し替え・追加はせず、あらすじと付いている文だけ直す
const LIMITED = new Set((arg("--limited") || "").split(",").filter(Boolean));
const DRY_RUN = args.includes("--dry-run");
const OUT_DIR = arg("--out", join(process.cwd(), "repair-out"));
const CONCURRENCY = Number(arg("--concurrency", "3"));
const CHECK_QUOTES = args.includes("--check-quotes");
// API を使わず、本文中の実際の位置から position を付け直し、セクションの一覧も合わせる（本文を直したあとに使う）
const FIX_POSITIONS = args.includes("--fix-positions");
if (!VERDICTS_DIR && !CHECK_QUOTES && !FIX_POSITIONS) {
  console.error("--verdicts <フォルダ> を指定してください（引用照合だけなら --check-quotes）");
  process.exit(1);
}

let _client = null;
const client = () => (_client ??= new Anthropic());
const usageTotal = { input: 0, cache_write: 0, cache_read: 0, output: 0, calls: 0 };

// ---------------------------------------------------------------------------
// 文字数ルール
// ---------------------------------------------------------------------------
function summaryRange(c) {
  if (c <= 2500) return [60, 100];
  if (c <= 5000) return [100, 200];
  if (c <= 10000) return [200, 300];
  if (c <= 20000) return [300, 400];
  return [400, 500];
}
function targetCount(c) {
  if (c <= 5000) return [3, 5];
  if (c <= 20000) return [5, 8];
  if (c <= 50000) return [8, 12];
  if (c <= 100000) return [10, 15];
  return [12, 16];
}

// ---------------------------------------------------------------------------
// 本文照合
// ---------------------------------------------------------------------------
const SENT_END = "。！？!?…";
const CLOSERS = "」』）)";

const RUBY = /（[ぁ-ゖァ-ヺー・]+）/g;
const LOOSE_DROP = /[\s「」『』]/;

/**
 * 本文の照合用インデックス。
 *   strict: 空白・改行だけを除いた本文
 *   loose:  さらにルビ（かな）と「」『』を除いた本文（台詞の括弧やルビの有無だけの差を許す）
 * どちらも、1文字ごとに元の本文での位置を持つ。
 */
function buildIndex(text) {
  const rubySkip = new Uint8Array(text.length);
  for (const m of text.matchAll(RUBY)) for (let i = m.index; i < m.index + m[0].length; i++) rubySkip[i] = 1;
  let strict = "";
  const smap = [];
  let loose = "";
  const lmap = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) continue;
    strict += ch;
    smap.push(i);
    if (rubySkip[i] || LOOSE_DROP.test(ch)) continue;
    loose += ch;
    lmap.push(i);
  }
  return { strict, smap, loose, lmap };
}
// ルビの親字を決める｜（src/lib/ruby.tsx の「｜親字（よみ）」）は外して比べる（本文の側は repairWork で外してある）
const toStrict = (s) => dropRubyMarks(s).replace(/\s+/g, "");
const toLoose = (s) => dropRubyMarks(s).replace(RUBY, "").replace(/[\s「」『』]/g, "").replace(/。$/, "");

/**
 * 文の終わりで切れているか。
 * 書き出し側は見ない（「一体人間は〜」の「一体」を落とすような頭の省略は、読んで意味が通る限り許す）。
 * 終わり側は、句点などで終わるか、本文でその直後に文の切れ目（句点・閉じ括弧・改行）が来ること。
 */
function boundaryOK(readable, start, end, lastCh) {
  const after = end >= readable.length ? "\n" : readable[end];
  // 「　」「（」: 歌の後の作者名・番号注記（「　（晶子）」「（二九）」）
  return SENT_END.includes(lastCh) || CLOSERS.includes(after) || SENT_END.includes(after) || ["\n", "　", "（"].includes(after);
}

/**
 * 引用が本文にあり、文の切れ目で区切られているかを調べる。
 * 台詞の「」の有無、末尾の「。」の有無、ルビの有無だけの差は正しい引用として扱う。
 * 返り値: { ok, start, end, reason }
 */
function locateQuote(readable, idx, quote) {
  const q = toStrict(quote);
  if (q.length < 10) return { ok: false, reason: `短すぎ(${q.length}字)` };
  if (quote.length > 60) return { ok: false, reason: `長すぎ(${quote.length}字)` };
  // 詩の行末などで改行が続いても、読点で終わる一文はカードで途切れて見えるので採らない
  if (/[、，,]$/.test(quote.trim())) return { ok: false, reason: "読点で終わる" };
  let firstFound = null;
  for (const [hay, map, needle] of [
    [idx.strict, idx.smap, q],
    [idx.loose, idx.lmap, toLoose(quote)],
  ]) {
    if (!needle) continue;
    let from = 0;
    while (true) {
      const ni = hay.indexOf(needle, from);
      if (ni < 0) break;
      const start = map[ni];
      const end = map[ni + needle.length - 1] + 1;
      if (firstFound === null) firstFound = { start, end };
      if (boundaryOK(readable, start, end, needle[needle.length - 1])) return { ok: true, start, end };
      from = ni + 1;
    }
  }
  if (firstFound) return { ok: false, start: firstFound.start, end: firstFound.end, reason: "文の途中から始まる、または文の途中で終わる" };
  return { ok: false, reason: "本文にない" };
}

function paragraphOf(readable, pos) {
  return readable.lastIndexOf("\n", pos);
}

/** 本文中の位置からラベルを決める */
function positionLabel(readable, start) {
  // タイトル・著者行を除いた本文の、最初の3文以内なら冒頭
  const bodyStart = readable.search(/\n\n/) >= 0 && readable.search(/\n\n/) < 80 ? readable.search(/\n\n/) : 0;
  const sentencesBefore = (readable.slice(bodyStart, start).match(/[。！？]/g) || []).length;
  const sentencesAfter = (readable.slice(start).match(/[。！？]/g) || []).length;
  if (sentencesBefore <= 2 && start - bodyStart < 300) return "冒頭";
  if (sentencesAfter <= 3) return "ラスト";
  const rel = start / readable.length;
  if (rel < 0.3) return "序盤";
  if (rel < 0.7) return "中盤";
  return "終盤";
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
const SYSTEM_PROMPT = `あなたは「ひとふみ」の編集者です。

「ひとふみ」は、日本の名作文学から心に刺さる一文（＝ひとふみ）を切り出し、そこから作品全文の読書体験へつなげるスマホアプリです。読者は10〜30代の読書初心者で、SNSのようにスクロールしながら一文に出会います。

画面では次のように見えます。
- ひとふみの一文だけが、作品名・著者名とともにカードに大きく表示される。感情（emotion）と「〜とき」（situation）がタグとして付く。
- 「この言葉の背景を見る」を押すと、explanation が「背景解説」として表示され、その下に hook が出る。
- 作品ページには one_line（見出し）と summary（あらすじ）が出る。

あなたの仕事は、すでにあるデータのうち、点検で問題が見つかった所を直すことです。直すときに守ることは次のとおりです。
- 本文（readable）に書かれていることだけを根拠にする。本文にない出来事・台詞・設定を書かない。作品の一般的な評判や別訳の有名な台詞を持ち込まない。
- ひとふみの一文は、本文の一字一句そのままの引用にする（ルビの括弧も本文どおり）。文の途中で切らない。句点を足したり語句を変えたりしない。
- explanation は、友達に話すようなくだけた口調でよい（「〜なんだよね」調）。ただし、誰が誰に向けて言った言葉か、その場面で何が起きているかを正確に押さえる。読み違え・誇張・作品にない展開のほのめかしをしない。
- 「現代のSNS」「うつ病」のような安易・軽率なたとえは使わない。
- 本文の後半に、同じ内容が別の言い回しでもう一度入っている作品がある。その場合、新しく選ぶ一文は最初に出てくる方から選ぶ。
- explanation と hook は「この先を読みたくなる」ためのもの。その一文を理解するのに必要な範囲を超えて、結末や大きなどんでん返しを明かさない（結末まで書いてよいのは summary だけ）。`;

/** 一時的な失敗（過負荷・接続切れ・JSON 不正）は3回まで再試行する。refusal と max_tokens は再試行しない */
async function callJSON(opts) {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await callJSONOnce(opts);
    } catch (e) {
      lastErr = e;
      if (/refusal|max_tokens/.test(e.message) || e.status === 400 || e.status === 401 || e.status === 403) throw e;
      await new Promise((r) => setTimeout(r, 15000 * attempt));
    }
  }
  throw lastErr;
}

async function callJSONOnce({ textBlock, instruction, maxTokens = 32000, label }) {
  const params = {
    model: MODEL,
    max_tokens: maxTokens,
    system: SYSTEM_PROMPT,
    // スキーマは全呼び出しで同じものを使う（スキーマが変わると本文のキャッシュが効かなくなるため）
    output_config: { effort: "high", format: { type: "json_schema", schema: RESULT_SCHEMA } },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: textBlock, cache_control: { type: "ephemeral" } },
          { type: "text", text: instruction },
        ],
      },
    ],
  };
  const stream = client().beta.messages.stream(params);
  const msg = await stream.finalMessage();
  const u = msg.usage || {};
  usageTotal.input += u.input_tokens || 0;
  usageTotal.cache_write += u.cache_creation_input_tokens || 0;
  usageTotal.cache_read += u.cache_read_input_tokens || 0;
  usageTotal.output += u.output_tokens || 0;
  usageTotal.calls++;
  // 拒否で別のモデルに切り替わった呼び出しを記録する（_summary.json の usage.fallbacks）
  if (msg.model && msg.model !== MODEL) (usageTotal.fallbacks ||= []).push(`${label}: ${msg.model}`);
  if (msg.stop_reason === "refusal") throw new Error(`${label}: refusal (${msg.stop_details?.category ?? "?"})`);
  if (msg.stop_reason === "max_tokens") throw new Error(`${label}: max_tokens に達した`);
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return JSON.parse(text);
}

function costUSD() {
  return (
    (usageTotal.input * 4 + usageTotal.cache_write * 5 + usageTotal.cache_read * 0.2 + usageTotal.output * 20) /
    1e6
  ).toFixed(2);
}

// ---------------------------------------------------------------------------
// スキーマ
// ---------------------------------------------------------------------------

const FIELD_PROPS = {
  emotion: { type: "string" },
  situation: { type: "string" },
  impact_type: { type: "string", enum: ["共感", "驚き", "問い"] },
  context_hint: { type: "string" },
  explanation: { type: "string" },
  hook: { type: "string" },
};

const RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "one_line", "quote_fixes", "rewrites", "new_punchlines"],
  properties: {
    summary: { type: "string" },
    one_line: { type: "string" },
    quote_fixes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "fixed_text"],
        properties: { id: { type: "string" }, fixed_text: { type: "string" } },
      },
    },
    rewrites: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", ...Object.keys(FIELD_PROPS)],
        properties: { id: { type: "string" }, ...FIELD_PROPS },
      },
    },
    new_punchlines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", ...Object.keys(FIELD_PROPS)],
        properties: { text: { type: "string" }, ...FIELD_PROPS },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// 1作品の修正
// ---------------------------------------------------------------------------
// 点検で replace とされた理由が「引用が本文と合っていない」だけなら、本文から引き直して同じ箇所を使う
const QUOTE_REASON = /照合|truncated|altered|missing|引用|本文にない|本文中に見つからない|改変|途中で切|句点|字の違い|字形|振り仮名|ルビ|注釈を外|一字一句|言い回し|別訳/;
// 内容（選び方）に理由があるものは引き直さずに差し替える
const CONTENT_REASON = /文脈|状況説明|説明文|経過|単独|意味が(取れ|通じ|分から)|弱い|インパクト|心が動|同じ段落|同一段落|重複|人名|注釈なし|注釈がない|別の場面|立ち止ま|別作品|題名の作品/;

/** 引き直した一文が、元の引用と同じ箇所を指しているか */
function sameSentence(a, b) {
  const x = toLoose(a);
  const y = toLoose(b);
  if (!x || !y) return false;
  if (y.includes(x.slice(0, 12)) || x.includes(y.slice(0, 12))) return true;
  const bg = (t) => {
    const m = new Map();
    for (let i = 0; i < t.length - 1; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) || 0) + 1);
    return m;
  };
  const A = bg(x);
  const B = bg(y);
  let inter = 0;
  for (const [k, c] of A) inter += Math.min(c, B.get(k) || 0);
  return (2 * inter) / (x.length - 1 + (y.length - 1)) >= 0.5;
}

async function repairWork(workId) {
  const file = join(WORKS_DIR, `${workId}.json`);
  const work = JSON.parse(readFileSync(file, "utf8"));
  const verdict = JSON.parse(readFileSync(join(VERDICTS_DIR, `${workId}.json`), "utf8"));
  // 本文が二重に入っている作品があるため、2度目以降に出てくる同じ行は除いて扱う（作品ファイルの本文は変えない）
  // ルビの｜も外す（API に渡す本文・引用と比べる本文・カードの一文に｜を入れない）
  const fullReadable = work.sections.map((s) => dropRubyMarks(s.readable || s.original || "")).join("\n\n");
  const readable = dedupLines(fullReadable);
  const idx = buildIndex(readable);
  const log = { work_id: workId, dedup_removed_chars: fullReadable.length - readable.length, summary: null, one_line: null, fixed_quotes: [], replaced: [], added: [], rewritten: [], position_changed: [], skipped: [], errors: [] };
  const textBlock = `作品: ${work.author}『${work.title}』（${work.year || "発表年不明"}年、${work.genre || ""}）\n\n=== 本文（readable 全文）===\n${readable}`;

  // ---- 1. あらすじ ----
  const sv = verdict.summary?.verdict;
  const ov = verdict.one_line?.verdict;
  const needSummary = (sv === "wrong" || sv === "minor") && !PROTECT_SUMMARY.has(workId);
  const needOneLine = ov === "wrong" || ov === "minor";
  if (needSummary || needOneLine) {
    const [min, max] = summaryRange(work.char_count || readable.length);
    const instruction = `この作品のあらすじ（summary）と見出し（one_line）を、本文全体を読んだうえで書いてください。quote_fixes・rewrites・new_punchlines は空の配列にしてください。

いまのもの:
- one_line: ${work.one_line}
- summary: ${work.summary}

点検で見つかった問題:
${[...(verdict.summary?.problems || []).map((p) => `- summary: ${p}`), ...(verdict.one_line?.problems || []).map((p) => `- one_line: ${p}`)].join("\n") || "- （具体的な指摘なし。全体に弱い）"}

summary のルール:
- ${min}〜${max}字（厳守）。
- 物語は導入・展開・結末まで、本文の最後まで踏まえて書く（ネタバレしてよい）。随筆・詩・評論は内容の要点と特徴をまとめる。
- 本文にない出来事・結末を書かない。人名・関係・出来事は本文どおりに。
- 作品名・著者名は入れない。読みたくなる文章にするが、決まり文句（「〜の傑作である」など）で埋めない。

one_line のルール:
- 30字以内。作品の核を一言で。いまのものに問題がなければ、いまのものをそのまま返してよい。`;
    try {
      let out = await callJSON({ textBlock, instruction, maxTokens: 16000, label: `${workId}/summary` });
      if (needSummary) {
        const len = out.summary.length;
        if (len >= min * 0.9 && len <= max * 1.05) {
          log.summary = { before: work.summary, after: out.summary };
          work.summary = out.summary;
        } else log.skipped.push(`summary: 長さ${len}字が範囲外(${min}-${max})のため据え置き`);
      }
      if (needOneLine && out.one_line && out.one_line.length <= 40 && out.one_line !== work.one_line) {
        log.one_line = { before: work.one_line, after: out.one_line };
        work.one_line = out.one_line;
      }
    } catch (e) {
      log.errors.push(`summary: ${e.message}`);
    }
  }

  // ---- 2. ひとふみ ----
  const vById = Object.fromEntries((verdict.punchlines || []).map((p) => [p.id, p]));
  const pls = work.punchlines || [];
  const quoteFixIds = [];
  const replaceIds = [];
  const rewriteIds = [];
  const limited = LIMITED.has(workId);
  for (const p of pls) {
    const v = vById[p.id];
    const loc = locateQuote(readable, idx, p.text);
    // 源氏物語（晶子訳）の各帖の頭にある晶子自作の歌は、紫式部の本文ではないので選ばない
    const akikoPoem = loc.ok && workId.startsWith("genji_") && /^[\s　]*（晶子）/.test(readable.slice(loc.end, loc.end + 12));
    if (!limited && (v?.selection === "replace" || akikoPoem)) {
      const why = v?.selection_reason || "";
      if (!loc.ok && QUOTE_REASON.test(why) && !CONTENT_REASON.test(why)) {
        // 引用の不正確さだけが理由。本文から引き直し、付いている文も引き直した一文に合わせて書き直す
        quoteFixIds.push(p.id);
        rewriteIds.push(p.id);
      } else {
        replaceIds.push(p.id);
      }
      continue;
    }
    // keep / weak は、点検で本文と照らして残すと判断したもの。引用の機械照合の結果にかかわらず一文はそのまま
    const fieldBad = !!v && (
      ["wrong", "minor"].includes(v.explanation) ||
      ["wrong", "minor"].includes(v.hook) ||
      ["wrong", "minor"].includes(v.context_hint) ||
      v.situation === "off" ||
      v.emotion === "off");
    // 点検で指摘がなくても、文字数・書式の決まりを外れているものは書き直す
    const ruleBad = fieldsOK(p).length > 0;
    if (fieldBad || ruleBad) rewriteIds.push(p.id);
  }
  const keptCount = pls.length - quoteFixIds.length - replaceIds.length;
  const [tmin] = targetCount(readable.length);
  // 差し替え分 + 目安の下限に足りない分。引用修正が失敗した分は後で追加で埋める
  const wantNew = limited ? 0 : Math.max(replaceIds.length, tmin - keptCount - quoteFixIds.length, 0);

  if (quoteFixIds.length || replaceIds.length || rewriteIds.length || wantNew > 0) {
    const describe = (p) => {
      const v = vById[p.id] || {};
      return `- id: ${p.id}\n  text: ${p.text}\n  emotion: ${p.emotion} / situation: ${p.situation} / impact_type: ${p.impact_type}\n  context_hint: ${p.context_hint}\n  explanation: ${p.explanation}\n  hook: ${p.hook}\n  点検の指摘: ${(v.problems || []).join(" / ") || v.selection_reason || "なし"}`;
    };
    const keep = pls.filter((p) => !quoteFixIds.includes(p.id) && !replaceIds.includes(p.id));
    const instruction = `この作品の「ひとふみ」を直してください。作業は3つです。該当がない作業は空の配列を返してください。summary と one_line は空文字にしてください。

## 残すひとふみ（参考。新しく選ぶ一文はこれらと重複させず、同じ段落からも選ばない）
${keep.map((p) => `- ${p.id}: ${p.text}`).join("\n") || "（なし）"}

## 作業1: quote_fixes（引用が本文と一致しないもの）
次のひとふみは、本文の文章と一字一句は一致していないか、文の途中で切れています。本文から、本来引用したかった一文を探し、本文どおりに書き写して fixed_text に入れてください。
- fixed_text は本文にある「完結した一文」そのまま（10〜60字）。文の途中で切ったり、複数の文をつないだりしない。台詞の「」は外してよい。
- その一文が60字を超える、本文に見つからない、などで正確に引けないときは fixed_text を空文字 "" にする。
${quoteFixIds.map((id) => describe(pls.find((p) => p.id === id))).join("\n") || "（なし）"}

## 作業2: rewrites（一文は残し、付いている文を書き直すもの）
次のひとふみは、一文はそのまま残します（作業1の対象のものは、作業1で引き直した一文に合わせて書いてください。作業1で空文字にしたものは省いてよい）。点検の指摘を踏まえ、emotion・situation・impact_type・context_hint・explanation・hook をすべて返してください。問題のない欄は今の内容をそのまま返してよい。
${rewriteIds.map((id) => describe(pls.find((p) => p.id === id))).join("\n") || "（なし）"}

## 作業3: new_punchlines（新しく選ぶもの）
新しいひとふみを ${wantNew} 個選んでください（作業1で空文字にしたものがあれば、その数だけ多めに選ぶ）。
${replaceIds.length ? `次のひとふみは差し替えます（選び方が不適切）。これらに代わる一文を選んでください:\n${replaceIds.map((id) => describe(pls.find((p) => p.id === id))).join("\n")}` : ""}
選び方:
- 作品を知らない20代が、スマホでこの一文だけを見て「何これ、気になる」と立ち止まる一文。文学的価値より初見のインパクト。
- 前後の文脈がなくても意味が通じ、それだけで心が動く、完結した一文（20〜60字、理想は30〜50字）。
- 本文の一字一句そのまま。文の途中で切らない。台詞の「」は外してよい。
- ただの状況説明・風景描写、人名に頼りすぎる文、ルビや注釈がないと読めない文は選ばない。
- 源氏物語の各帖の頭にある「（晶子）」と付いた歌は訳者の自作なので選ばない。
- 読み仮名が括弧なしで本文に混ざって崩れている文（例: 「宿屋やどやの夜具やぐ」）は選ばない。
- 残すひとふみと合わせて、作品内の位置（序盤・中盤・終盤）と感情が偏らないようにする。
- 残すひとふみの impact_type は ${["共感", "驚き", "問い"].map((t) => `${t}${keep.filter((p) => p.impact_type === t).length}個`).join("・")}。0個の種類があれば、新しく選ぶ中に必ず入れる。

## 各欄のルール（作業2・3共通）
- emotion: 感情を表す1語（例: ${EMOTIONS.join("、")}）
- situation: 「〜とき」で終わる。読者がいつこの言葉に出会うとよいか。
- impact_type: 共感・驚き・問い のどれか
- context_hint: 80字以内。その一文が出てくる場面の正確な説明（誰が、どんな状況で）。
- explanation: 150字以内、2〜3文。くだけた口調で、この一文の何がすごいのか、背景に何があるのかを伝える。場面の読み違えをしない。
- hook: 40字以内。続きを読みたくなる一言。本文にない展開をほのめかさない。`;
    let out;
    try {
      out = await callJSON({ textBlock, instruction, maxTokens: 48000, label: `${workId}/punchlines` });
    } catch (e) {
      log.errors.push(`punchlines: ${e.message}`);
      out = null;
    }
    if (out) applyPunchlineResult(work, readable, idx, out, { quoteFixIds, replaceIds, rewriteIds }, log);

    // 差し替え・引用修正で数が目安の下限を割ったら、もう一度だけ新しい一文を選ばせる
    const short = tmin - work.punchlines.length;
    if (out && short > 0 && !limited) {
      const topUp = `この作品の「ひとふみ」を ${short} 個、新しく選んでください。summary と one_line は空文字、quote_fixes と rewrites は空の配列にし、new_punchlines だけを返してください。

## いまあるひとふみ（重複させず、同じ段落からも選ばない）
${work.punchlines.map((p) => `- ${p.text}`).join("\n")}

## 選び方
- 作品を知らない20代が、スマホでこの一文だけを見て「何これ、気になる」と立ち止まる一文。文学的価値より初見のインパクト。
- 前後の文脈がなくても意味が通じ、それだけで心が動く、完結した一文（20〜60字、理想は30〜50字）。本文の一字一句そのまま。文の途中で切らない。台詞の「」は外してよい。
- ただの状況説明・風景描写、人名に頼りすぎる文、ルビや注釈がないと読めない文は選ばない。
- いまあるものと合わせて、作品内の位置と感情が偏らないようにする。

## 各欄のルール
- emotion: 感情を表す1語（例: ${EMOTIONS.join("、")}）
- situation: 「〜とき」で終わる。
- impact_type: 共感・驚き・問い のどれか
- context_hint: 80字以内。その一文が出てくる場面の正確な説明。
- explanation: 150字以内、2〜3文。くだけた口調で、この一文の何がすごいのか、背景に何があるのか。場面の読み違えをしない。
- hook: 40字以内。本文にない展開をほのめかさない。`;
      try {
        const out2 = await callJSON({ textBlock, instruction: topUp, maxTokens: 32000, label: `${workId}/topup` });
        applyPunchlineResult(work, readable, idx, { quote_fixes: [], rewrites: [], new_punchlines: out2.new_punchlines || [] }, { quoteFixIds: [], replaceIds: [], rewriteIds: [] }, log);
      } catch (e) {
        log.errors.push(`topup: ${e.message}`);
      }
    }
  }

  // ---- 3. position を実位置から ----
  fixPositions(work, readable, idx, log);

  // セクションのパンチライン一覧を、差し替え後のパンチラインに合わせる
  const sync = syncPunchlineIds(work);
  if (sync.unlocated.length) log.errors.push(`punchline_ids: どのセクションにも入れられない ${sync.unlocated.join(", ")}`);

  // char_count・目安数の確認だけ記録
  log.final_count = work.punchlines.length;
  writeFileSync(join(OUT_DIR, `${workId}.log.json`), JSON.stringify(log, null, 1));
  if (!DRY_RUN) {
    writeFileSync(file, JSON.stringify(work, null, 2) + (readFileSync(file, "utf8").endsWith("\n") ? "\n" : ""));
  } else {
    writeFileSync(join(OUT_DIR, `${workId}.proposed.json`), JSON.stringify({ one_line: work.one_line, summary: work.summary, punchlines: work.punchlines }, null, 1));
  }
  return log;
}

/** 同じ行（20字以上）が2度目以降に出てきたら除く */
function dedupLines(text) {
  const seen = new Set();
  return text
    .split("\n")
    .filter((line) => {
      const k = line.replace(/\s+/g, "");
      if (k.length < 20) return true;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .join("\n");
}

function nextIdFactory(work) {
  let max = 0;
  for (const p of work.punchlines) {
    const m = p.id.match(/-(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return () => `${work.work_id}-${String(++max).padStart(3, "0")}`;
}

function fieldsOK(f) {
  const errs = [];
  if (!/^[^\s,、，・]{1,6}$/.test(f.emotion || "")) errs.push(`emotion「${f.emotion}」`);
  if (!/とき$/.test(f.situation || "")) errs.push("situation が「とき」で終わらない");
  if ((f.context_hint || "").length > 80) errs.push(`context_hint ${f.context_hint.length}字`);
  if ((f.explanation || "").length > 150) errs.push(`explanation ${f.explanation.length}字`);
  if ((f.hook || "").length > 40) errs.push(`hook ${f.hook.length}字`);
  return errs;
}

function setFields(p, f) {
  // 日本語の文字のあいだに紛れた半角スペースを取る
  const clean = (v) => (typeof v === "string" ? v.replace(/([^\x00-\x7F]) +(?=[^\x00-\x7F])/g, "$1").trim() : v);
  const prevEmotion = p.emotion;
  for (const k of Object.keys(FIELD_PROPS)) if (f[k] !== undefined) p[k] = clean(f[k]);
  // 色は感情に結びついている。感情が変わったとき（と新しいひとふみ）だけ付け直す
  if (!Array.isArray(p.gradient) || p.gradient.length === 0 || p.emotion !== prevEmotion) {
    p.gradient = GRADIENT_PALETTE[p.emotion] || GRADIENT_PALETTE.default;
  }
  if (Array.isArray(p.tags)) p.tags = [p.emotion, p.impact_type];
}

function applyPunchlineResult(work, readable, idx, out, ids, log) {
  const byId = Object.fromEntries(work.punchlines.map((p) => [p.id, p]));
  const usedParas = new Set();
  const usedTexts = new Set();
  const remove = new Set();

  // 残すものの段落を先に押さえる
  for (const p of work.punchlines) {
    if (ids.quoteFixIds.includes(p.id) || ids.replaceIds.includes(p.id)) continue;
    const loc = locateQuote(readable, idx, p.text);
    if (loc.ok) usedParas.add(paragraphOf(readable, loc.start));
    usedTexts.add(p.text.replace(/\s+/g, ""));
  }

  // 作業1: 引用の修正。同じ箇所の一文なら ID を保つ。別の一文になったら古い ID は欠番にし、新しい番号で足す
  const nextId = nextIdFactory(work);
  const added = [];
  const fromFix = {};
  for (const id of ids.quoteFixIds) {
    const p = byId[id];
    const fx = (out.quote_fixes || []).find((x) => x.id === id);
    const fixed = fx?.fixed_text?.trim() ? readableSlice(readable, idx, fx.fixed_text) : null;
    const loc = fixed ? locateQuote(readable, idx, fixed) : null;
    const para = loc?.ok ? paragraphOf(readable, loc.start) : null;
    const key = fixed ? fixed.replace(/\s+/g, "") : null;
    if (!loc?.ok || usedParas.has(para) || usedTexts.has(key)) {
      remove.add(id);
      log.replaced.push({ id, text: p.text, reason: fixed ? (loc?.ok ? "段落・文の重複" : loc?.reason) : "正確に引けない" });
      continue;
    }
    usedParas.add(para);
    usedTexts.add(key);
    if (sameSentence(p.text, fixed)) {
      log.fixed_quotes.push({ id, before: p.text, after: fixed });
      p.text = fixed;
    } else {
      remove.add(id);
      fromFix[id] = { text: fixed, start: loc.start };
      log.replaced.push({ id, text: p.text, reason: `本来の一文「${fixed.slice(0, 20)}…」が別の文だったため、新しい番号で追加` });
    }
  }
  for (const id of ids.replaceIds) {
    remove.add(id);
    log.replaced.push({ id, text: byId[id].text, reason: "選び方が不適切（点検）" });
  }

  // 作業2: 付いている文の書き直し
  for (const rw of out.rewrites || []) {
    const p = byId[rw.id];
    const errs = fieldsOK(rw);
    if (fromFix[rw.id]) {
      const { text, start } = fromFix[rw.id];
      if (errs.length) {
        log.skipped.push(`${rw.id} の引き直し「${text.slice(0, 30)}」: ${errs.join("、")}`);
        continue;
      }
      const np = { id: nextId(), text, emotion: "", situation: "", impact_type: "", position: positionLabel(readable, start), context_hint: "", explanation: "", hook: "", gradient: [] };
      setFields(np, rw);
      added.push(np);
      log.added.push({ id: np.id, text: np.text, explanation: np.explanation, from: rw.id });
      delete fromFix[rw.id];
      continue;
    }
    if (!p || remove.has(rw.id)) continue;
    if (errs.length) {
      log.skipped.push(`${rw.id} rewrite: ${errs.join("、")}`);
      continue;
    }
    const before = { emotion: p.emotion, situation: p.situation, context_hint: p.context_hint, explanation: p.explanation, hook: p.hook };
    setFields(p, rw);
    log.rewritten.push({ id: rw.id, before, after: { emotion: p.emotion, situation: p.situation, context_hint: p.context_hint, explanation: p.explanation, hook: p.hook } });
  }

  for (const id of Object.keys(fromFix)) log.skipped.push(`${id} の引き直し: 付ける文が返ってこなかった`);

  // 作業3: 新しい一文
  for (const np of out.new_punchlines || []) {
    const text = readableSlice(readable, idx, np.text);
    const loc = text ? locateQuote(readable, idx, text) : { ok: false, reason: "本文にない" };
    if (!loc.ok) {
      log.skipped.push(`新規「${np.text.slice(0, 30)}」: ${loc.reason}`);
      continue;
    }
    if (work.work_id.startsWith("genji_") && /^[\s　]*（晶子）/.test(readable.slice(loc.end, loc.end + 12))) {
      log.skipped.push(`新規「${text.slice(0, 30)}」: 晶子の歌`);
      continue;
    }
    const para = paragraphOf(readable, loc.start);
    const key = text.replace(/\s+/g, "");
    if (usedParas.has(para) || usedTexts.has(key)) {
      log.skipped.push(`新規「${text.slice(0, 30)}」: 既存と同じ段落・文`);
      continue;
    }
    const errs = fieldsOK(np);
    if (errs.length) {
      log.skipped.push(`新規「${text.slice(0, 30)}」: ${errs.join("、")}`);
      continue;
    }
    const p = { id: nextId(), text, emotion: "", situation: "", impact_type: "", position: positionLabel(readable, loc.start), context_hint: "", explanation: "", hook: "", gradient: [] };
    setFields(p, np);
    const sample = work.punchlines[0];
    if (sample && Array.isArray(sample.tags)) p.tags = [p.emotion, p.impact_type];
    usedParas.add(para);
    usedTexts.add(key);
    added.push(p);
    log.added.push({ id: p.id, text: p.text, explanation: p.explanation });
  }

  // 既存の並び順は変えない。新しいものは末尾に足す
  work.punchlines = work.punchlines.filter((p) => !remove.has(p.id)).concat(added);
}

/**
 * モデルが返した引用を整える。
 * 本文と（空白を除いて）一字一句同じなら本文の表記をそのまま使う。
 * ルビ・台詞の括弧・末尾の句点だけが違うなら、モデルの表記（ルビなし）を使う。
 * それ以外の差があれば null。
 */
function readableSlice(readable, idx, quote) {
  let q = toStrict(quote);
  if (q.startsWith("「") && !q.includes("」")) q = q.slice(1);
  if (q.endsWith("」") && !q.includes("「")) q = q.slice(0, -1);
  if (!q) return null;
  // カードの一文には読み仮名の括弧を付けない（既存のひとふみの書き方に合わせる。本文の照合・付箋のハイライトは括弧を無視する）
  const ni = idx.strict.indexOf(q);
  if (ni >= 0) {
    const start = idx.smap[ni];
    const end = idx.smap[ni + q.length - 1] + 1;
    return readable.slice(start, end).replace(/\s*\n\s*/g, "").replace(RUBY, "");
  }
  const lq = toLoose(q);
  if (lq && idx.loose.includes(lq)) return q.replace(RUBY, "");
  return null;
}

function fixPositions(work, readable, idx, log) {
  const locs = work.punchlines.map((p) => ({ p, loc: locateQuote(readable, idx, p.text) }));
  let usedHead = false;
  let usedTail = false;
  for (const { p, loc } of locs) {
    if (loc.start === undefined) continue;
    let label = positionLabel(readable, loc.start);
    if (label === "冒頭") label = usedHead ? "序盤" : ((usedHead = true), "冒頭");
    if (label === "ラスト") label = usedTail ? "終盤" : ((usedTail = true), "ラスト");
    if (label !== p.position) {
      log.position_changed.push({ id: p.id, before: p.position, after: label });
      p.position = label;
    }
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
/** API を使わず、全作品のひとふみの引用を照合して結果だけを表示する */
function checkQuotes() {
  let total = 0;
  const bad = [];
  for (const f of readdirSync(WORKS_DIR).filter((f) => f.endsWith(".json")).sort()) {
    const work = JSON.parse(readFileSync(join(WORKS_DIR, f), "utf8"));
    if (!work.sections) continue;
    const readable = work.sections.map((s) => dropRubyMarks(s.readable || s.original || "")).join("\n\n");
    const idx = buildIndex(readable);
    for (const p of work.punchlines || []) {
      total++;
      const loc = locateQuote(readable, idx, p.text);
      if (!loc.ok) bad.push(`${p.id}\t${loc.reason}\t${p.text}`);
    }
  }
  console.log(bad.join("\n"));
  console.log(`\n${total}個中 ${bad.length}個が本文と一致しない、または文の途中で切れている`);
}

/** API を使わず、position を本文中の実際の位置から付け直し、punchline_ids も合わせる */
function fixPositionsOnly() {
  for (const f of readdirSync(WORKS_DIR).filter((f) => f.endsWith(".json")).sort()) {
    const file = join(WORKS_DIR, f);
    const raw = readFileSync(file, "utf8");
    const work = JSON.parse(raw);
    if (!work.sections || (ONLY && !ONLY.has(work.work_id))) continue;
    const readable = work.sections.map((s) => dropRubyMarks(s.readable || s.original || "")).join("\n\n");
    const log = { position_changed: [] };
    fixPositions(work, readable, buildIndex(readable), log);
    const sync = syncPunchlineIds(work);
    writeFileSync(file, JSON.stringify(work, null, 2) + (raw.endsWith("\n") ? "\n" : ""));
    const changes = log.position_changed.map((c) => `${c.id} ${c.before}→${c.after}`).join(", ");
    console.log(`${work.work_id}: position ${log.position_changed.length}件${changes ? ` (${changes})` : ""}${sync.unlocated.length ? ` / 一覧に入れられない ${sync.unlocated.join(",")}` : ""}`);
  }
}

async function main() {
  if (CHECK_QUOTES) return checkQuotes();
  if (FIX_POSITIONS) return fixPositionsOnly();
  mkdirSync(OUT_DIR, { recursive: true });
  const ids = readdirSync(VERDICTS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""))
    .filter((id) => existsSync(join(WORKS_DIR, `${id}.json`)))
    .filter((id) => !ONLY || ONLY.has(id))
    .filter((id) => !SKIP.has(id))
    .sort();
  console.log(`対象: ${ids.length}作品 / モデル: ${MODEL}${DRY_RUN ? " (dry-run)" : ""}`);
  const queue = [...ids];
  const results = [];
  async function worker() {
    while (queue.length) {
      const id = queue.shift();
      try {
        const log = await repairWork(id);
        results.push(log);
        console.log(
          `✓ ${id}: あらすじ${log.summary ? "更新" : "-"} / 引用修正${log.fixed_quotes.length} / 差し替え${log.replaced.length} / 追加${log.added.length} / 書き直し${log.rewritten.length} / position${log.position_changed.length}${log.errors.length ? ` / エラー: ${log.errors.join("; ")}` : ""}  [累計 $${costUSD()}]`,
        );
      } catch (e) {
        console.error(`✗ ${id}: ${e.message}`);
        results.push({ work_id: id, errors: [e.message] });
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  writeFileSync(join(OUT_DIR, "_summary.json"), JSON.stringify({ usage: usageTotal, cost_usd: costUSD(), results: results.map((r) => ({ work_id: r.work_id, errors: r.errors })) }, null, 1));
  console.log(`\n完了: ${results.length}作品 / API呼び出し ${usageTotal.calls}回 / 推定 $${costUSD()}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
