#!/usr/bin/env node
/**
 * 作品を足すための処理。段ごとに分かれていて、途中から続けられる。
 * 依頼の文は scripts/lib/work-prompts.mjs、返ってきたものの検査は scripts/lib/work-checks.mjs。
 * 決まりに外れたものは手で直さず、理由を添えて API に頼み直す。
 *
 * 使い方（キーは環境変数 ANTHROPIC_API_KEY）:
 *   node scripts/add-work.mjs toru    --id <id> --url <青空文庫のカードのURL>   原文を取り込む（--original <ファイル> でもよい）
 *   node scripts/add-work.mjs wakeru  --id <id>   長い段落（TE の long を超えるもの）を、話の切れ目で分ける
 *   node scripts/add-work.mjs yomi    --id <id>   「読みやすく」を作る（手で作ったものを使うときは --readable <ファイル>。1行が1段落）
 *   node scripts/add-work.mjs ichibun --id <id>   一文を選び、説明を付ける
 *   node scripts/add-work.mjs arasuji --id <id>   あらすじ・一行の紹介・札を作る
 *   node scripts/add-work.mjs kumu    --id <id>   作品の JSON に組み立てる（置き場に書く。--write で src/data/works にも書く）
 *   node scripts/add-work.mjs zenbu   --id <id>   wakeru から kumu まで続けて行う（できている段は飛ばす）
 *   --yarinaosu を付けると、できている段も作り直す
 *
 * 置き場は .drafts/tsuika/<id>/（--dir で変えられる）。src には kumu --write のときだけ書く。
 *
 * toru のあと、置き場に config.json を書く（人が原文を読んで決める。API に推測させない）:
 *   { "title", "author", "year", "genre",           題・作者・発表年・ジャンル（小説／童話／エッセイ／評論・思想／詩・短歌・俳句／戯曲）
 *     "te": "karui" | "futsu" | "kobun" | "shi",    手の入れ方（work-prompts.mjs の TE）。shi は詩集で、行と連の切れ目を原文のまま組む
 *     "heads": ["春の岬", …],                       詩の題の行。出てくる順に全部書く。「## 」の小見出しになる（shi だけ）
 *     "sections": [{ "from": 段落の番号（または段落の頭の文字）, "title": "章の題" }],
 *     "drop": ["外す行の頭"],                        本文でない行（題・作者・訳注の一覧など）
 *     "marks": ["一", "○", "訳注"],                 「原文」にだけ残す、番号・見出し・注の行（1字と、漢数字だけの番号はその行全体、ほかは行の頭で合わせる）
 *     "splitAt": "』",  "splitOriginal": true,       底本に段落がない作品だけ。この字のあとで段落にし、「原文」も分ける
 *     "fix": [["直す前", "直した後"]],                取り込みで崩れた字だけ（理由を fixNote に書く）
 *     "notes", "famous", "brief", "tags" }          依頼に足す、この作品だけの決まり（なくてもよい）
 */
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { cleanAozoraNotes, extractMainText, htmlToText } from "./lib/aozora-html.mjs";
import { generateJson } from "./lib/claude-api.mjs";
import { syncPunchlineIds } from "./lib/punchline-sections.mjs";
import { bare, checkArasuji, checkIchibun, checkYomi, counts, plain, punchlineRange } from "./lib/work-checks.mjs";
import * as P from "./lib/work-prompts.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WORKS_DIR = join(ROOT, "src/data/works");
const CHUNK = 2400; // 「読みやすく」を1回に頼む原文の字数
const TRIES = 4; // 決まりに外れたときに頼み直す回数（最初の1回をふくむ）

// 一文・作品の色。いちばん近い気持ちの色を使い、表にない気持ちは default
const GRADIENT_PALETTE = {
  怒り: ["#E17055", "#D63031"],
  決意: ["#0984E3", "#0652DD"],
  孤独: ["#2D3436", "#535C68"],
  切なさ: ["#E84393", "#B53471"],
  希望: ["#00B894", "#009432"],
  悲しみ: ["#636E72", "#2D3436"],
  喜び: ["#FDCB6E", "#F39C12"],
  恐怖: ["#6C5CE7", "#4834D4"],
  驚き: ["#FD79A8", "#E84393"],
  哲学: ["#DFE6E9", "#636E72"],
  皮肉: ["#FFEAA7", "#FDCB6E"],
  郷愁: ["#FAB1A0", "#E17055"],
  静寂: ["#B2BEC3", "#636E72"],
  default: ["#74B9FF", "#0984E3"],
};

const args = process.argv.slice(2);
const step = args[0];
const opt = (k) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const id = opt("id");
const STEPS = ["toru", "wakeru", "yomi", "ichibun", "arasuji", "kumu", "zenbu"];
if (!STEPS.includes(step) || !id || !/^[a-z0-9_]+$/.test(id)) {
  console.error(`使い方: node scripts/add-work.mjs <${STEPS.join("|")}> --id <作品ID>（くわしくは、このファイルの頭）`);
  process.exit(1);
}
const redo = args.includes("--yarinaosu");
const DIR = opt("dir") || join(ROOT, ".drafts/tsuika", id);
const at = (f) => join(DIR, f);
const load = (f) => JSON.parse(readFileSync(at(f), "utf-8"));
const save = (f, v) => writeFileSync(at(f), typeof v === "string" ? v : `${JSON.stringify(v, null, 2)}\n`);
const log = (m) => console.log(`[${id}] ${m}`);
let _client;
const client = () => (_client ??= new Anthropic());

// ---------------------------------------------------------------------------

async function toru() {
  mkdirSync(DIR, { recursive: true });
  let text;
  let source;
  if (opt("original")) {
    text = readFileSync(opt("original"), "utf-8").trim();
    source = "手もとのファイル";
  } else {
    const url = opt("url");
    if (!url) throw new Error("--url か --original がいる");
    const card = await (await fetch(url)).text();
    const m = card.match(/href="(\.\/files\/[^"]+\.html)"/i);
    if (!m) throw new Error("カードのページに本文の HTML が見つからない");
    const u = new URL(m[1], url).href;
    const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
    const html = new TextDecoder(/utf-8/i.test(buf.toString("latin1", 0, 600)) ? "utf-8" : "shift_jis").decode(buf);
    const full = cleanAozoraNotes(htmlToText(extractMainText(html)));
    const k = full.indexOf("底本：");
    text = (k > 0 ? full.slice(0, k) : full).trim();
    const bib = htmlToText((html.match(/<div[^>]*class="bibliographical_information"[\s\S]*?<\/body>/i) || [k > 0 ? full.slice(k) : ""])[0]);
    source = `${u}\n${bib.replace(/\n+/g, " / ")}`;
  }
  // くり返しの記号を開く（われ／＼ → われわれ、つく／″＼ → つくづく）。サイトの原文には、この記号を残さない
  text = text.replace(/([^\s（）])([^\s（）])／(″?)＼/g, (m, x, y, voiced) => {
    if (voiced && !/[か-とは-ほカ-トハ-ホ]/.test(x)) return m;
    const to = x + y + (voiced ? (x + "\u3099").normalize("NFC") : x) + y;
    log(`くり返しの記号を開いた: ${m} → ${to}`);
    return to;
  });
  if (/／″?＼/.test(text)) log("確かめる: 開けなかったくり返しの記号がある（moto.txt を手で直す）");
  save("moto.txt", text);
  save("shoshi.txt", source);
  const lines = text.split("\n").filter((x) => x.trim());
  log(`取り込んだ: ${text.replace(/\s/g, "").length}字、${lines.length}段落、最長${Math.max(...lines.map((x) => plain(x).length))}字`);
  const odd = text.match(/［＃[^］]*］|※/g);
  if (odd) log(`確かめる: 片付かなかった注記 ${[...new Set(odd)].join(" ")}`);
}

/** 原文を段落（units）にする。{ n, p: 元の段落の番号, s: 章の番号, original, mark? } */
async function wakeru() {
  const cfg = load("config.json");
  let text = readFileSync(at("moto.txt"), "utf-8");
  for (const [a, b] of cfg.fix ?? []) {
    if (!text.includes(a)) throw new Error(`fix の「${a}」が原文にない`);
    text = text.split(a).join(b);
  }
  // 古い HTML では、読み仮名の中に空白が入っている（「き れい」）
  text = text.replace(/（([ぁ-んァ-ヺー]+(?:[ \u3000]+[ぁ-んァ-ヺー]*)+)）/g, (_, r) => `（${r.replace(/[ \u3000]/g, "")}）`);
  if (cfg.splitAt) text = text.split(cfg.splitAt).join(`${cfg.splitAt}\n`);
  const drop = [...(cfg.drop ?? [])];
  const verse = cfg.te === "shi";
  const heads = [...(cfg.heads ?? [])];
  const paras = [];
  let dropping = false;
  let blank = 0;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      blank++;
      continue;
    }
    if (cfg.dropFrom && line.startsWith(cfg.dropFrom)) dropping = true;
    const d = drop.findIndex((x) => line.startsWith(x));
    if (dropping) continue;
    if (d >= 0) {
      drop.splice(d, 1);
      continue;
    }
    const para = { p: paras.length + 1, text: line };
    if (verse) {
      // 青空文庫の HTML では、行のあいだの空行が1つ、連の切れ目の空行が3つ以上になる
      if (heads.length && line === heads[0]) {
        heads.shift();
        para.head = true;
      }
      para.gap = para.head || paras.at(-1)?.head || blank >= 3;
    }
    blank = 0;
    paras.push(para);
  }
  if (heads.length) throw new Error(`詩の題の行が見つからない: ${heads[0]}`);
  if (drop.length) throw new Error(`drop の行が見つからない: ${drop.join(" / ")}`);

  // 長い段落を分ける
  const LONG = P.TE[cfg.te].long;
  const cutsOf = new Map();
  let left = paras.filter((x) => plain(x.text).length > LONG).map((x) => ({ n: x.p, text: x.text }));
  for (let t = 0; left.length && t < TRIES; t++) {
    const next = [];
    // 1回に頼むのは1万字くらいまで
    for (const group of chunkBy(left, 10000)) {
      const { system, user } = P.wakeruPrompt(group, LONG);
      const r = await generateJson(client(), { system, messages: [{ role: "user", content: user }], schema: P.wakeruSchema, maxTokens: 16000 });
      for (const it of group) {
        const pos = [];
        let ok = true;
        for (const c of r.cuts.filter((x) => x.n === it.n)) {
          const i = it.text.indexOf(c.head);
          if (i <= 0 || it.text.indexOf(c.head, i + 1) >= 0 || !/[。」』！？…―）]$/.test(it.text.slice(0, i))) ok = false;
          else pos.push(i);
        }
        const cut = [...new Set(pos)].sort((a, b) => a - b);
        const parts = cut.concat(it.text.length).map((e, k) => it.text.slice(k ? cut[k - 1] : 0, e));
        const longest = Math.max(...parts.map((x) => plain(x).length));
        if (ok && longest <= LONG) cutsOf.set(it.n, parts);
        else {
          if (t === TRIES - 1 && parts.length > 1) {
            cutsOf.set(it.n, parts);
            log(`確かめる: 段落${it.n}は、分けても最長${longest}字`);
          } else next.push(it);
        }
      }
    }
    left = next;
  }
  if (left.length) throw new Error(`分けられない段落: ${left.map((x) => x.n).join(", ")}`);

  const units = [];
  // 漢数字だけの章番号は、行全体で合わせる（「二十」が「二十一の男を…」という本文の行に当たらないように）
  const isMark = (t) => (cfg.marks ?? []).some((m) => (m.length === 1 || /^[一二三四五六七八九十百]+$/.test(m) ? t === m : t.startsWith(m)));
  for (const para of paras) {
    if (isMark(para.text)) {
      units.push({ n: units.length + 1, p: para.p, original: para.text, mark: true });
      continue;
    }
    for (const part of cutsOf.get(para.p) ?? [para.text]) {
      units.push({ n: units.length + 1, p: para.p, original: part.trim(), ...(verse && { gap: para.gap, head: para.head }) });
    }
  }
  // 章
  let s = -1;
  const rest = [...cfg.sections];
  units.forEach((u, i) => {
    // 章の頭の番号や印の行は、その章に入れる
    const m = u.mark && !units[i + 1]?.mark ? units[i + 1] : u;
    const starts = (x) => x && (typeof rest[0].from === "number" ? x.p === rest[0].from : x.original.startsWith(rest[0].from));
    if (rest.length && (starts(u) || starts(m))) {
      rest.shift();
      s++;
    }
    if (s < 0) throw new Error(`最初の章の from「${rest[0]?.from}」が、最初の段落の頭と合わない: ${u.original.slice(0, 20)}`);
    u.s = s;
  });
  if (rest.length) throw new Error(`章の from が見つからない: ${rest.map((x) => x.from).join(" / ")}`);
  save("units.json", units);
  const sizes = cfg.sections.map((sec, i) => `${sec.title}（${units.filter((u) => u.s === i).reduce((a, u) => a + plain(u.original).length, 0)}字）`);
  log(`段落 ${paras.length} → ${units.length}。章: ${sizes.join("、")}`);
}

function chunkBy(items, max) {
  const out = [[]];
  let size = 0;
  for (const it of items) {
    const len = (it.text ?? it.original).length;
    if (size && size + len > max) {
      out.push([]);
      size = 0;
    }
    out.at(-1).push(it);
    size += len;
  }
  return out.filter((x) => x.length);
}

async function yomi() {
  const cfg = load("config.json");
  const units = load("units.json");
  if (redo) for (const u of units) delete u.readable;
  if (opt("readable")) {
    const lines = readFileSync(opt("readable"), "utf-8").split("\n").map((x) => x.trim()).filter(Boolean);
    const own = units.filter((u) => !u.mark);
    if (lines.length !== own.length) throw new Error(`段落の数が合わない（原文${own.length}、手で作ったもの${lines.length}）。units.json の段落に合わせる`);
    own.forEach((u, i) => (u.readable = lines[i]));
    save("units.json", units);
    for (const u of own) for (const w of checkYomi(cfg, u.original, u.readable)) log(`  【${u.n}】${w}`);
    return log(`手で作った「読みやすく」${lines.length}段落を入れた`);
  }
  const whole = units.map((u) => u.original).join("\n");
  // 作品の全文は毎回同じなので、キャッシュに置く
  const system = [{ type: "text", text: P.yomiSystem(cfg, whole), cache_control: { type: "ephemeral" } }];
  const body = units.filter((u) => !u.mark);
  const bySection = cfg.sections.map((_, i) => body.filter((u) => u.s === i));
  const chunks = bySection.flatMap((us) => chunkBy(us, CHUNK));
  const bad = [];
  // 場面の切れ目の印だけの行は、そのまま写す
  for (const u of body) if (/^[＊*×○◇☆★…・\s]+$/.test(u.original)) u.readable = u.original;
  for (const [ci, chunk] of chunks.entries()) {
    if (chunk.every((u) => u.readable)) continue;
    const i0 = body.indexOf(chunk[0]);
    const before = body.slice(Math.max(0, i0 - 3), i0).map((u) => u.readable);
    let ask = chunk;
    let retry;
    for (let t = 0; t < TRIES && ask.length; t++) {
      const r = await generateJson(client(), {
        system,
        messages: [{ role: "user", content: P.yomiUser({ items: ask.map((u) => ({ n: u.n, text: u.original })), before, retry }) }],
        schema: P.yomiSchema,
        maxTokens: 32000,
      });
      const got = new Map(r.items.map((x) => [x.n, x.text.trim()]));
      retry = [];
      for (const u of ask) {
        const text = got.get(u.n);
        const why = checkYomi(cfg, u.original, text);
        if (!why.length) u.readable = text;
        else retry.push({ n: u.n, text, why });
      }
      ask = ask.filter((u) => retry.some((x) => x.n === u.n));
    }
    for (const r of retry ?? []) {
      // 頼み直しても外れたままのものは、いちばん新しいものを入れて、人が見る
      units.find((u) => u.n === r.n).readable = r.text;
      bad.push(r);
    }
    save("units.json", units);
    log(`読みやすく ${ci + 1}/${chunks.length}`);
  }
  save("yomi-miru.json", bad);
  const a = body.reduce((x, u) => x + bare(u.original).length, 0);
  const b = body.reduce((x, u) => x + bare(u.readable).length, 0);
  log(`読みやすく: 元${a}字 → ${b}字（${Math.round((b / a) * 100)}%）、そのままの段落 ${body.filter((u) => plain(u.original) === plain(u.readable)).length}/${body.length}、人が見る所 ${bad.length}`);
  for (const r of bad) log(`  【${r.n}】${r.why.join(" / ")}`);
}

const numbered = (units, key) => units.filter((u) => !u.mark).map((u) => `【${u.n}】${u[key]}`).join("\n");
const charCount = (units) => counts(units.map((u) => u.original)).char_count;

async function ichibun() {
  const cfg = load("config.json");
  const units = load("units.json");
  const range = punchlineRange(charCount(units), cfg.genre);
  let retry;
  let list;
  let errors;
  for (let t = 0; t < TRIES; t++) {
    const { system, user } = P.ichibunPrompt(cfg, { min: range[0], max: range[1], body: numbered(units, "readable"), original: numbered(units, "original"), retry });
    list = (await generateJson(client(), { system, messages: [{ role: "user", content: user }], schema: P.ichibunSchema, maxTokens: 32000 })).punchlines;
    list.sort((a, b) => a.n - b.n);
    errors = checkIchibun(cfg, list, units, range);
    if (!errors.length) break;
    log(`一文: 外れた所 ${errors.length}（${t + 1}回目）`);
    retry = { list, errors };
  }
  save("ichibun.json", list);
  save("ichibun-miru.json", errors);
  log(`一文: ${list.length}個、人が見る所 ${errors.length}`);
  for (const e of errors) log(`  ${e}`);
}

async function arasuji() {
  const cfg = load("config.json");
  const units = load("units.json");
  const body = units.filter((u) => !u.mark).map((u) => u.readable).join("\n");
  let retry;
  let s;
  let errors;
  for (let t = 0; t < TRIES; t++) {
    const { system, user } = P.arasujiPrompt(cfg, { body, brief: cfg.brief, retry });
    s = await generateJson(client(), { system, messages: [{ role: "user", content: user }], schema: P.arasujiSchema, maxTokens: 16000 });
    errors = checkArasuji(cfg, s, body);
    if (!errors.length) break;
    log(`あらすじ: ${errors.join(" / ")}（${t + 1}回目）`);
    retry = { last: s, errors };
  }
  save("arasuji.json", s);
  log(`あらすじ: ${plain(s.summary).length}字「${s.one_line}」${s.tags.join("・")} 人が見る所 ${errors.length}`);
}

function kumu() {
  const cfg = load("config.json");
  const units = load("units.json");
  const list = load("ichibun.json");
  const s = load("arasuji.json");
  const color = (e) => GRADIENT_PALETTE[e] ?? GRADIENT_PALETTE.default;
  const count = {};
  for (const p of list) count[p.emotion] = (count[p.emotion] ?? 0) + 1;
  const main = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
  const head = `${cfg.title}\n${cfg.author}\n\n`;
  const sections = cfg.sections.map((sec, i) => {
    const us = units.filter((u) => u.s === i);
    // 「原文」は、もとの段落のまま（splitOriginal のときだけ、分けた形にする）
    const paras = [];
    for (const u of us) {
      const last = paras.at(-1);
      if (last && last.p === u.p && !cfg.splitOriginal) last.text += u.original;
      else paras.push({ p: u.p, text: u.original });
    }
    if (cfg.te === "shi") {
      // 詩は行を続けて組み、連と連、題と本文のあいだだけをあける
      const set = (key) => us.map((u, k) => (k ? (u.gap ? "\n\n" : "\n") : "") + (u.head ? "## " : "") + u[key]).join("");
      return { section_id: i + 1, title: sec.title, original: (i ? "" : head) + set("original"), readable: (i ? "" : head) + set("readable"), punchline_ids: [] };
    }
    return {
      section_id: i + 1,
      title: sec.title,
      original: (i ? "" : head) + paras.map((x) => x.text).join("\n\n"),
      readable: (i ? "" : head) + us.filter((u) => !u.mark).map((u) => u.readable).join("\n\n"),
      punchline_ids: [],
    };
  });
  // 字数と時間は、組み上がった章から数える（update-counts.mjs と同じ）
  const total = counts(sections.map((s) => s.original));
  const work = {
    work_id: id,
    title: cfg.title,
    author: cfg.author,
    year: cfg.year,
    genre: cfg.genre,
    tags: cfg.tags ?? s.tags,
    reading_time_min: total.reading_time_min,
    char_count: total.char_count,
    one_line: s.one_line,
    summary: s.summary,
    gradient: color(main),
    punchlines: list.map((p, i) => ({
      id: `${id}-${String(i + 1).padStart(3, "0")}`,
      text: p.text,
      emotion: p.emotion,
      situation: p.situation,
      impact_type: p.impact_type,
      position: p.position,
      context_hint: p.context_hint,
      explanation: p.explanation,
      hook: p.hook,
      gradient: color(p.emotion),
    })),
    sections,
  };
  const sync = syncPunchlineIds(work);
  if (sync.unlocated.length || sync.partial.length || sync.fromOriginal.length) throw new Error(`本文で見つからない一文: ${[...sync.unlocated, ...sync.partial, ...sync.fromOriginal].join(", ")}`);
  save(`${id}.json`, work);
  // 言い回しが原文と違う一文は、原文も画面に出す（src/data/sentence-originals.json に入れる形）
  const wording = (t) => plain(t).replace(/[\s、。，．・！？!?…―—「」『』]/g, "");
  const originals = {};
  list.forEach((p, i) => {
    if (wording(p.original) !== wording(p.text)) originals[work.punchlines[i].id] = plain(p.original);
  });
  save("sentence-originals.json", originals);
  log(`組み立てた: ${work.char_count}字、${work.reading_time_min}分、${sections.length}章、一文${list.length}`);
  if (args.includes("--write")) {
    const out = join(WORKS_DIR, `${id}.json`);
    if (existsSync(out) && !args.includes("--uwagaki")) throw new Error(`${out} はもうある（上書きするなら --uwagaki）`);
    writeFileSync(out, JSON.stringify(work, null, 2));
    log(`書いた: ${out}`);
  }
}

const RUN = { toru, wakeru, yomi, ichibun, arasuji, kumu };
if (step !== "zenbu") await RUN[step]();
else {
  if (redo || !existsSync(at("units.json"))) await wakeru();
  await yomi();
  if (redo || !existsSync(at("ichibun.json"))) await ichibun();
  if (redo || !existsSync(at("arasuji.json"))) await arasuji();
  kumu();
}
