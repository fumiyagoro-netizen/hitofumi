/**
 * いまある作品の「読みやすく」が、仕様書 §16.5 の線（字数の割合・文の長さ・旧仮名など）に入っているかを測る。
 *   node scripts/check-yomi.mjs <work_id>             直前のコミットから変わった段落だけ
 *   node scripts/check-yomi.mjs --ref origin/main <work_id>
 *   node scripts/check-yomi.mjs --all <work_id>       全部の段落
 *   --te karui|futsu|kobun                            直し方（省くと futsu）
 *
 * 線は、新しく作る本文のための目安。前からある本文には外れている所も多いので、出ても止めない（終わりの番号は 0）。
 * 線に合わせるためだけに直さない（docs/WRITING.md の2章）。
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { mustBeWorks, takeRef } from "./lib/args.mjs";
import { checkYomi } from "./lib/work-checks.mjs";
import { TE } from "./lib/work-prompts.mjs";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const ref = takeRef(args);
const teAt = args.indexOf("--te");
const te = teAt >= 0 ? args.splice(teAt, 2)[1] : "futsu";
const all = args.includes("--all");
const ids = mustBeWorks(args.filter((a) => a !== "--all"));
if (!ids.length || !TE[te]) {
  console.log(`使い方: node scripts/check-yomi.mjs [--ref <前の版>] [--all] [--te ${Object.keys(TE).join("|")}] <work_id>…`);
  process.exit(1);
}

/** 章の段落を、原文の段落と組にする。あとから分けた段落（readable_split）は、分ける前のひとつにまとめる。組にできない章は null */
function pairs(section) {
  const added = new Set(section.readable_split?.lines ?? []);
  const groups = [];
  section.readable.split("\n").forEach((line, i) => {
    if (added.has(i) && groups.length) groups.at(-1).push([i, line]);
    else groups.push([[i, line]]);
  });
  const filled = groups.filter((g) => g.some(([, line]) => line.trim()));
  const originals = section.original.split("\n").filter((line) => line.trim());
  return { groups: filled, originals: filled.length === originals.length ? originals : null };
}

for (const id of ids) {
  const file = `src/data/works/${id}.json`;
  const work = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  let before = null;
  if (!all) {
    try {
      before = JSON.parse(execFileSync("git", ["show", `${ref}:${file}`], { cwd: root, maxBuffer: 1e9, stdio: ["ignore", "pipe", "ignore"] }).toString());
    } catch {
      console.log(`${id}: 前の版にない作品なので、全部の段落を見る`);
    }
  }
  let seen = 0;
  let out = 0;
  let unpaired = 0;
  work.sections.forEach((section, s) => {
    const old = before && new Set(before.sections.flatMap((x) => x.readable.split("\n")));
    const { groups, originals } = pairs(section);
    groups.forEach((group, g) => {
      const lines = group.filter(([, line]) => line.trim() && line.trim() !== "---" && !line.startsWith("## "));
      if (!lines.length || (old && lines.every(([, line]) => old.has(line)))) return;
      seen++;
      const whole = lines.map(([, line]) => line).join("");
      const src = originals?.[g];
      if (!src) unpaired++;
      // 字数の割合は、分ける前の段落ごと。文の長さなどは、いまの段落ごと
      const why = [
        ...(src ? checkYomi({ te }, src, whole).filter((w) => /^(短|長)すぎる|「」の数/.test(w)) : []),
        ...lines.flatMap(([, line]) => checkYomi({ te }, line, line)),
      ];
      if (!why.length) return;
      out++;
      console.log(`⚠️ ${id} ${s + 1}章 ${lines[0][0] + 1}行「${whole.trim().slice(0, 16)}…」\n   ${why.join("\n   ")}`);
    });
  });
  console.log(`${id}（${te}）: ${all || !before ? "全部" : "変わった"} ${seen} 段落を見て、線の外 ${out}${unpaired ? `。原文と組にできず、割合を見ていない ${unpaired}` : ""}`);
}
