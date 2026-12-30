#!/usr/bin/env node
/**
 * 作品ページに出る文を、画面と同じ順で1つの文書にして出す。直す前と、直したあとに、通して読むためのもの。
 *
 * 使い方: node scripts/show-page.mjs <work_id>…
 *
 * 閉じてある所には「（閉じてある）」と付ける。一文の下の文は、画面と同じく notes があればそれを、なければ解説の初めだけを出す。
 * 切り方は src/lib/format.ts の leadOf・withoutSeriesName と同じ。そちらを変えたらここも合わせる。データは変えない。
 */
import fs from "node:fs";
import path from "node:path";

const read = (p) => {
  const file = path.resolve(import.meta.dirname, "../src/data", p);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : undefined;
};

const TURN = /^(けれど|しかし|ところが|だが|でも|ただ、|ただし|それでも|とはいえ|なのに|それなのに|かといって)/;
function leadOf(text = "") {
  let depth = 0;
  let lead = "";
  for (const c of text) {
    lead += c;
    if ("「『（".includes(c)) depth++;
    else if ("」』）".includes(c)) depth = Math.max(0, depth - 1);
    else if (c === "。" && depth === 0 && lead.length >= 50 && !TURN.test(text.slice(lead.length))) break;
  }
  return lead;
}
function withoutSeriesName(note, title) {
  const series = title.match(/^(.+?)（\d+ /)?.[1];
  for (const head of series ? [`『${series}』の`, `『${series}』で、`] : []) if (note.startsWith(head)) return note.slice(head.length);
  return note;
}

const answers = read("answers.json");
const originals = read("sentence-originals.json");
const openings = read("openings.json");
const openingNotes = read("opening-notes.json");
const original = (s) => (s ? `（原文）${s}` : "");

const ids = process.argv.slice(2);
if (!ids.length) {
  console.log("使い方: node scripts/show-page.mjs <work_id>…");
  process.exit(1);
}
for (const id of ids) {
  const w = read(`works/${id}.json`);
  if (!w) {
    console.log(`作品がない: ${id}`);
    process.exitCode = 1;
    continue;
  }
  const g = read(`guides/${id}.json`) ?? {};
  const a = answers[id] ?? {};
  const opening = openings[id];
  const inEnding = new Set(a.inEnding);
  const sentence = (p) =>
    [`- 「${p.text}」（${p.id}）`, original(originals[p.id]), withoutSeriesName(a.notes?.[p.id] ?? leadOf(p.explanation), w.title)].filter(Boolean).join("\n  ");
  const shown = w.punchlines.filter((p) => p.text !== opening?.text);
  const part = (title, ...body) => {
    const text = body.flat().filter(Boolean);
    return text.length ? [`## ${title}`, ...text] : [];
  };

  console.log(
    [
      `# 『${w.title}』 ${w.author}（${w.year}年）`,
      `（見出しの一言）${w.one_line}`,
      ...part("あらすじ", a.brief ? `**${a.brief}**` : "", w.summary),
      ...part(
        "結末まで（閉じてある）",
        g.ending,
        a.last ? `最後の一文: ${a.last.text}` : "",
        original(a.last?.original),
        shown.filter((p) => inEnding.has(p.id)).map(sentence),
      ),
      ...part("主な登場人物", (g.characters ?? []).map((c) => `- ${c.name}: ${c.note}`)),
      ...part("書きだし", opening?.text, original(opening?.original), openingNotes[id]),
      ...part("名言・心に残る一文", shown.filter((p) => !inEnding.has(p.id)).map(sentence)),
      ...part("よくある疑問", (a.questions ?? []).map((q) => `### ${q.q}${q.spoiler ? "（閉じてある）" : ""}\n${q.a}`)),
      ...part("読みどころ", (g.highlights ?? []).map((h) => `### ${h.title}\n${h.body}`)),
      ...part("書かれた時代と背景", g.background),
      ...part("あわせて読みたい", (g.related ?? []).map((r) => `- 『${read(`works/${r.work_id}.json`)?.title ?? r.work_id}』: ${r.reason}`)),
    ].join("\n\n") + "\n",
  );
}
