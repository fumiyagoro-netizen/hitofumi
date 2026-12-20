#!/usr/bin/env node
/**
 * repair-works.mjs で直したあとの確認（API は使わない）。
 * git の --base（省略時 HEAD）の作品データと、いまの作品データ・修正ログ・点検結果を突き合わせる。
 *
 * Usage:
 *   node scripts/check-repair.mjs --verdicts <点検結果フォルダ> --logs <修正ログフォルダ> [--skip id1,id2] [--protect kagi] [--base <コミット>]
 *
 * 確かめること:
 *   1. 同じ ID が別の一文を指していない（引用の直しで同じ箇所の一文に替えたものは可）
 *   2. 点検で summary=wrong の作品は summary が変わっている
 *   3. 点検で explanation / hook / context_hint が wrong のひとふみは、書き直されたか差し替えられている
 *   4. ひとふみの数が目安の下限を割っていない、前より減っていない
 *   5. 守るべきあらすじ（--protect）は1字も変わっていない
 *   6. いまのひとふみの引用が本文にある
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { execFileSync } from "child_process";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { dropRubyMarks } from "./lib/ruby-marks.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const WORKS_DIR = join(ROOT, "src/data/works");
const args = process.argv.slice(2);
const arg = (n, d = null) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : d);
const VD = arg("--verdicts");
const LD = arg("--logs");
const SKIP = new Set((arg("--skip") || "").split(",").filter(Boolean));
const PROTECT = new Set((arg("--protect") || "kagi").split(",").filter(Boolean));
const BASE = arg("--base") || "HEAD";

// ルビの親字を決める｜（src/lib/ruby.tsx の「｜親字（よみ）」）も外して比べる
const norm = (s) => dropRubyMarks(s || "").replace(/（[ぁ-ゖァ-ヺー・]+）/g, "").replace(/[\s「」『』]/g, "").replace(/。$/, "");
function targetMin(c) {
  if (c <= 5000) return 3;
  if (c <= 20000) return 5;
  if (c <= 50000) return 8;
  if (c <= 100000) return 10;
  return 12;
}

const problems = [];
const stats = { works: 0, summaryChanged: 0, idsKept: 0, idsRetired: 0, idsAdded: 0, textFixed: 0 };
for (const f of readdirSync(WORKS_DIR).filter((f) => f.endsWith(".json")).sort()) {
  const id = f.slice(0, -5);
  let before;
  try {
    before = JSON.parse(execFileSync("git", ["show", `${BASE}:src/data/works/${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
  } catch {
    continue; // BASE にない作品（新規）は対象外
  }
  const after = JSON.parse(readFileSync(join(WORKS_DIR, f), "utf8"));
  const logPath = join(LD, `${id}.log.json`);
  const log = existsSync(logPath) ? JSON.parse(readFileSync(logPath, "utf8")) : null;
  const vPath = join(VD, f);
  const v = existsSync(vPath) ? JSON.parse(readFileSync(vPath, "utf8")) : null;
  stats.works++;

  // 5. 守るあらすじ
  if (PROTECT.has(id) && before.summary !== after.summary) problems.push(`${id}: 守るべき summary が変わっている`);
  if (before.summary !== after.summary) stats.summaryChanged++;

  // 1. ID と一文の対応
  const fixed = new Set((log?.fixed_quotes || []).map((x) => x.id));
  const afterById = Object.fromEntries(after.punchlines.map((p) => [p.id, p]));
  for (const p of before.punchlines) {
    const q = afterById[p.id];
    if (!q) {
      stats.idsRetired++;
      continue;
    }
    stats.idsKept++;
    if (q.text !== p.text) {
      if (fixed.has(p.id)) stats.textFixed++;
      else problems.push(`${p.id}: 一文が変わっているのに引用の直しとして記録されていない「${p.text.slice(0, 20)}」→「${q.text.slice(0, 20)}」`);
    }
  }
  const beforeIds = new Set(before.punchlines.map((p) => p.id));
  const maxBefore = Math.max(0, ...before.punchlines.map((p) => Number(p.id.match(/-(\d+)$/)?.[1] || 0)));
  for (const p of after.punchlines) {
    if (beforeIds.has(p.id)) continue;
    stats.idsAdded++;
    const n = Number(p.id.match(/-(\d+)$/)?.[1] || 0);
    if (n <= maxBefore) problems.push(`${p.id}: 新しい ID が既存の番号と重なるか、欠番を再利用している`);
  }
  if (new Set(after.punchlines.map((p) => p.id)).size !== after.punchlines.length) problems.push(`${id}: ID が重複している`);

  if (SKIP.has(id) || !v) continue;

  // 2. あらすじ
  if (v.summary?.verdict === "wrong" && !PROTECT.has(id) && before.summary === after.summary) problems.push(`${id}: summary=wrong なのに変わっていない`);

  // 3. 付いている文
  for (const pv of v.punchlines || []) {
    const bad = ["explanation", "hook", "context_hint"].filter((k) => pv[k] === "wrong");
    if (!bad.length) continue;
    const q = afterById[pv.id];
    if (!q) continue; // 差し替え済み
    const p = before.punchlines.find((x) => x.id === pv.id);
    const unchanged = bad.filter((k) => p && p[k] === q[k]);
    if (unchanged.length) problems.push(`${pv.id}: ${unchanged.join("・")}=wrong のまま変わっていない`);
  }

  // 4. 数
  const readable = after.sections.map((s) => s.readable || s.original || "").join("\n\n");
  const min = targetMin(readable.length);
  if (after.punchlines.length < Math.min(min, before.punchlines.length)) problems.push(`${id}: ひとふみが ${before.punchlines.length}→${after.punchlines.length} 個に減り、目安の下限 ${min} を割っている`);

  // 6. 引用
  const nr = norm(readable);
  for (const p of after.punchlines) if (!beforeIds.has(p.id) && !nr.includes(norm(p.text))) problems.push(`${p.id}: 新しい一文が本文にない「${p.text.slice(0, 30)}」`);
}
console.log(JSON.stringify(stats));
console.log(problems.length ? `問題 ${problems.length} 件\n` + problems.join("\n") : "問題なし");
process.exit(problems.length ? 1 : 0);
