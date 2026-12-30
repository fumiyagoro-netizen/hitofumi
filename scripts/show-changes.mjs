#!/usr/bin/env node
/**
 * 作品の JSON の、変わった所を行ごとに出す。章の本文は1つの長い文字列なので、git diff では読めないため。
 *
 * 使い方: node scripts/show-changes.mjs [--ref <コミット>] <work_id>…
 *   何も渡さないと、直前のコミット（HEAD）とくらべる。公開ずみの版とくらべるときは --ref origin/main
 *
 * 本文（original・readable）は変わった行を、章の題・あらすじ・一文の説明は変わった欄を、前と後の2行で出す。
 * 行の数が変わった章には ★ を付ける（読者の栞と付箋がずれる）。データは変えない。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const at = args.indexOf("--ref");
const ref = at >= 0 ? args.splice(at, 2)[1] : "HEAD";
if (!args.length || !ref) {
  console.log("使い方: node scripts/show-changes.mjs [--ref <コミット>] <work_id>…");
  process.exit(1);
}
const root = path.resolve(import.meta.dirname, "..");

for (const id of args) {
  const file = `src/data/works/${id}.json`;
  if (!fs.existsSync(path.join(root, file))) {
    console.log(`作品がない: ${id}`);
    process.exitCode = 1;
    continue;
  }
  let before;
  try {
    before = JSON.parse(execFileSync("git", ["show", `${ref}:${file}`], { cwd: root, maxBuffer: 1e9, stdio: ["ignore", "pipe", "ignore"] }));
  } catch {
    console.log(`${id}: ${ref} にはない作品（新しい作品）`);
    continue;
  }
  const after = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const out = [];
  const say = (where, a, b) => {
    if (a !== b) out.push(`${where}\n- ${a ?? "（なし）"}\n+ ${b ?? "（なし）"}`);
  };

  for (const key of Object.keys({ ...before, ...after })) {
    if (key !== "sections" && key !== "punchlines") say(key, JSON.stringify(before[key]), JSON.stringify(after[key]));
  }
  if (before.sections.length !== after.sections.length) out.push(`★章の数が変わった ${before.sections.length} → ${after.sections.length}`);
  after.sections.forEach((s, i) => {
    const old = before.sections[i];
    if (!old) return;
    say(`${i + 1}章 題`, old.title, s.title);
    for (const [key, label] of [["readable", "読みやすく"], ["original", "原文"]]) {
      const a = old[key].split("\n");
      const b = s[key].split("\n");
      if (a.length !== b.length) out.push(`★${i + 1}章 ${label} の行の数が変わった ${a.length} → ${b.length}`);
      else b.forEach((line, n) => say(`${i + 1}章 ${label} ${n + 1}行`, a[n], line));
    }
  });
  const old = new Map(before.punchlines.map((p) => [p.id, p]));
  for (const p of after.punchlines) {
    if (!old.has(p.id)) out.push(`一文を足した ${p.id}\n+ ${p.text}`);
    else for (const key of Object.keys({ ...old.get(p.id), ...p })) say(`${p.id} ${key}`, String(old.get(p.id)[key]), String(p[key]));
    old.delete(p.id);
  }
  for (const [gone, p] of old) out.push(`一文を消した ${gone}\n- ${p.text}`);

  console.log(`■ ${after.title}（${id}） ${ref} とくらべて ${out.length} か所`);
  if (out.length) console.log(`${out.join("\n\n")}\n`);
}
