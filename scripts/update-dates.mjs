#!/usr/bin/env node
/**
 * ページごとの「中身を最後に直した日」を src/data/updated.json に書く。サイトマップの lastmod に使う。
 *
 * 公開のたびにファイルの日付は新しくなるので、ファイルの日付は使えない（全ページが「今日直した」になり、
 * Google が日付を信用しなくなる）。中身から短い目印を作り、目印が変わったページだけを今日の日付にする。
 *
 *   node scripts/update-dates.mjs          直したページの日付を今日にする（作品・読みどころを直したら、コミットの前に）
 *   node scripts/update-dates.mjs --check  日付の付け忘れがないか見るだけ（あれば終了コード 1）
 *   node scripts/update-dates.mjs --init   git の記録から作り直す（ふだんは使わない）
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "src/data/updated.json");
const WORKS = "src/data/works";
const GUIDES = "src/data/guides";

const hash = (v) => createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 8);

/** 作品ページに出る中身（本文は入れない） */
const workContent = (w) => [w.title, w.author, w.year, w.genre, w.one_line, w.summary, w.tags, w.partial, w.sections.map((s) => s.title), w.punchlines.map((p) => p.text)];
/** 読むページに出る中身 */
const readContent = (w) => w.sections.map((s) => [s.title, s.original, s.readable]);

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
const ids = readdirSync(join(ROOT, WORKS)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
const load = (dir, id) => {
  const p = join(ROOT, dir, `${id}.json`);
  return existsSync(p) ? parse(readFileSync(p, "utf8")) : null;
};

/** いまの中身の目印: { work, read, guide, punchline } それぞれ id → 目印 */
function current() {
  const openings = load("src/data", "openings");
  const notes = load("src/data", "opening-notes");
  const answers = load("src/data", "answers");
  const now = { work: {}, read: {}, guide: {}, punchline: {} };
  for (const id of ids) {
    const w = load(WORKS, id);
    now.work[id] = hash(workContent(w));
    now.read[id] = hash(readContent(w));
    const g = load(GUIDES, id);
    if (g) now.guide[id] = hash(answers?.[id] ? [g, answers[id]] : g);
    for (const p of w.punchlines) now.punchline[p.id] = hash(p);
    if (openings?.[id]) now.punchline[`${id}-opening`] = hash([openings[id], notes?.[id]]);
  }
  return now;
}

/** git の記録を新しい順にたどり、いまと同じ中身になった日を探す */
function fromHistory(now) {
  const git = (...args) => execFileSync("git", args, { cwd: ROOT, maxBuffer: 1 << 30 });
  const out = { work: {}, read: {}, guide: {}, punchline: {} };
  const walk = (file, marksOf) => {
    const commits = git("log", "--format=%H %cs", "--", file).toString().trim().split("\n").filter(Boolean).map((l) => l.split(" "));
    const live = new Set();
    let first = true;
    for (const [sha, date] of commits) {
      let data = null;
      try {
        data = parse(git("show", `${sha}:${file}`).toString());
      } catch {}
      const marks = data ? marksOf(data) : [];
      const seen = new Map(marks.map(([kind, id, h]) => [`${kind}/${id}`, h]));
      if (first) for (const [kind, id] of marks) live.add(`${kind}/${id}`);
      first = false;
      for (const key of [...live]) {
        const [kind, id] = key.split("/");
        if (seen.get(key) === now[kind][id]) out[kind][id] = date;
        else live.delete(key);
      }
      if (live.size === 0) break;
    }
  };
  for (const id of ids) {
    walk(`${WORKS}/${id}.json`, (w) => [
      ["work", id, hash(workContent(w))],
      ["read", id, hash(readContent(w))],
      ...w.punchlines.map((p) => ["punchline", p.id, hash(p)]),
    ]);
    if (now.guide[id]) walk(`${GUIDES}/${id}.json`, (g) => [["guide", id, hash(g)]]);
  }
  return out;
}

const mode = process.argv[2];
if (mode && !["--check", "--init"].includes(mode)) {
  console.error(`✗ 知らない言葉: ${mode}（使えるのは --check と --init だけ。何も付けないと書きかえる）`);
  process.exit(1);
}
const now = current();
const saved = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
const history = mode === "--init" ? fromHistory(now) : null;

const changed = [];
const next = {};
for (const kind of Object.keys(now)) {
  next[kind] = {};
  for (const [id, h] of Object.entries(now[kind])) {
    const old = saved[kind]?.[id];
    if (history) next[kind][id] = [history[kind][id] ?? today, h];
    else if (old && old[1] === h) next[kind][id] = old;
    else {
      next[kind][id] = [today, h];
      changed.push(`${kind}/${id}`);
    }
  }
}

if (mode === "--check") {
  if (changed.length > 0) {
    console.log(`❌ 直した日の付け忘れ ${changed.length}件（node scripts/update-dates.mjs を流す）: ${changed.slice(0, 8).join(", ")}`);
    process.exit(1);
  }
  console.log("直した日 OK");
} else {
  // 1件1行（直した所だけが差分に出るように）
  const body = Object.entries(next)
    .map(([kind, m]) => `  "${kind}": {\n${Object.entries(m).map(([id, v]) => `    ${JSON.stringify(id)}: ${JSON.stringify(v)}`).join(",\n")}\n  }`)
    .join(",\n");
  writeFileSync(OUT, `{\n${body}\n}\n`);
  console.log(history ? "git の記録から作り直しました" : `今日の日付にした: ${changed.length}件`);
}
