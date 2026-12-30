#!/usr/bin/env node
/**
 * 本文を直したあと、読みどころ・紹介・一文の説明が引いている言葉（「」の中の8字以上）が、
 * 本文から消えていないかを点検する。
 *
 * 引用は、ほかの作品の本文から引いていることもある。前の版ではどこかの作品の本文にあったのに、
 * いまはどの作品にもないものを出す（check-guides.mjs は読みどころの中の、その作品の引用だけを見る）。
 *
 * 使い方: node scripts/check-quotes.mjs [--ref <前の版。省略時 HEAD>]
 *   `--ref` を省いて、版だけを渡してもよい。
 * 消えた引用があれば終了コード 1 で終わる。
 */
import fs from "node:fs";
import path from "node:path";
import cp from "node:child_process";
import { mustBeRef, takeRef } from "./lib/args.mjs";
process.chdir(path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."));
const args = process.argv.slice(2);
const REF = args[0] && !args.includes("--ref") ? mustBeRef(args[0]) : takeRef(args);
const n = (s) => s.replace(/（[ぁ-んァ-ヶー]+）|｜/g, "");
const cut = (x) => x.replace(/。$/, "");
const ids = fs.readdirSync("src/data/works").filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const body = (w) => n(w.sections.map((s) => s.readable + "\n" + s.original).join("\n"));
const now = new Map(), old = new Map();
for (const id of ids) {
  const raw = fs.readFileSync("src/data/works/" + id + ".json", "utf8");
  now.set(id, body(JSON.parse(raw)));
  let o = null;
  try { o = cp.execFileSync("git", ["show", REF + ":src/data/works/" + id + ".json"], { maxBuffer: 1e9, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { o = raw; }
  old.set(id, o === raw ? now.get(id) : body(JSON.parse(o)));
}
const changed = ids.filter((id) => old.get(id) !== now.get(id));
const allNow = [...now.values()];
let k = 0;
for (const id of ids) {
  const texts = [["読みどころ", fs.existsSync("src/data/guides/" + id + ".json") ? fs.readFileSync("src/data/guides/" + id + ".json", "utf8") : ""]];
  const w = JSON.parse(fs.readFileSync("src/data/works/" + id + ".json", "utf8"));
  texts.push(["紹介・一文の説明", [w.summary, w.one_line, ...w.punchlines.flatMap((p) => [p.context_hint, p.explanation, p.hook])].filter(Boolean).join("\n")]);
  for (const [where, t] of texts) for (const q of new Set([...t.matchAll(/「([^「」]{8,})」/g)].map((m) => cut(n(m[1]))))) {
    if (allNow.some((b) => b.includes(q))) continue;
    const was = changed.filter((c) => old.get(c).includes(q));
    if (was.length) { k++; console.log(id, where, "「" + q + "」", "前は", was.join(",")); }
  }
}
console.log("変わった作品", changed.length, "消えた引用", k);
process.exitCode = k ? 1 : 0;
