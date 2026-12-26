#!/usr/bin/env node
/**
 * 本文を直したあとも、読者が前の本文に挟んだ栞・貼った付箋が、同じ所に戻るかを点検する。
 *
 * 前の版の本文のあちこちに栞と付箋を付けたことにして、アプリと同じ探し方（src/lib の
 * locateShiori / rehomeBookmarks / computeBookmarkMarks）で、いまの本文での場所を求める。
 * 正しい場所は、前後 200 字あまりの文脈ごと新旧の本文を照らし合わせて決める（アプリはこれを使えない）。
 *
 * 前後の字（context）を覚えている印と、覚えていない印（2026-12-25 より前のもの）の両方で試し、悪いほうで決める。
 * 見るのは前の版からの 1 段だけ。もっと前の版の印も見るときは --ref にその版を渡す。
 *
 * 使い方: node scripts/check-marks.mjs [--ref <前の版。省略時 HEAD>] [work_id…]
 *   work_id を省くと、前の版から変わった作品をすべて見る（コミットの前に流す）。
 * 戻る割合が 95% に届かない作品があれば終了コード 1 で終わる。
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import ts from "typescript";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const refAt = args.indexOf("--ref");
const ref = refAt >= 0 ? args.splice(refAt, 2)[1] : "HEAD";
const git = (...a) => execFileSync("git", a, { cwd: root, maxBuffer: 1e9, stdio: ["ignore", "pipe", "ignore"] }).toString();
const ids = args.length
  ? args
  : git("diff", "--name-only", ref, "--", "src/data/works").split("\n").filter((f) => f.endsWith(".json")).map((f) => path.basename(f, ".json"));

/** 1 作品・1 本文あたりに試す数 */
const PER = 60;
const PASS = 0.95;
/** 栞が正しい段落に戻っていれば許す、位置のずれ（字）。文を並べかえた書き直しでは、正解の位置そのものが幅を持つ。読む画面の 1 枚より短い */
const SAME_LINE_OFF = 100;
/** 行の頭に来ない字。本文は禁則（line-break: strict）で組むので、栞がこの字から始まることはない */
const NOT_AT_LINE_HEAD = /[、。，．・：；！？!?」』）〕］｝〉》】ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶゝゞヽヾ々…‥]/;

// ── アプリの探し方をそのまま読み込む ──
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "check-marks-"));
process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
fs.symlinkSync(path.join(root, "node_modules"), path.join(tmp, "node_modules"));
for (const f of ["shiori.ts", "ruby.tsx", "highlight.tsx", "text-pick.ts", "storage.ts", "passage.ts", "line-split.ts"]) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, "src/lib", f), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  fs.writeFileSync(path.join(tmp, f.replace(/\.tsx?$/, ".js")), outputText.replace(/@\/lib\//g, "./"));
}
const load = createRequire(path.join(tmp, "x.js"));
const { locateShiori, excerptAt, leadAt } = load("./shiori.js");
const { rehomeBookmarks, computeBookmarkMarks, excerptOf } = load("./highlight.js");
const { visibleIndices } = load("./ruby.js");
const { contextOf } = load("./passage.js");

/** 見えている字を作品の頭からつなぎ、章・行・位置と行き来できるようにする */
function flatten(texts) {
  const lines = texts.map((t) => t.split("\n"));
  const chars = [];
  const at = { si: [], li: [], pos: [] };
  const first = lines.map(() => []);
  lines.forEach((ls, si) =>
    ls.forEach((line, li) => {
      first[si][li] = chars.length;
      for (const p of visibleIndices(line)) {
        if (/[\s　#]/.test(line[p])) continue;
        chars.push(line[p]);
        at.si.push(si);
        at.li.push(li);
        at.pos.push(p);
      }
    }),
  );
  const indexOf = (si, li, pos) => {
    let a = first[si][li];
    while (a < chars.length && at.si[a] === si && at.li[a] === li && at.pos[a] < pos) a++;
    return a;
  };
  return { lines, text: chars.join(""), ...at, indexOf };
}

function gramIndex(text) {
  const m = new Map();
  for (let i = 0; i + 3 <= text.length; i++) {
    const g = text.slice(i, i + 3);
    const a = m.get(g);
    if (!a) m.set(g, [i]);
    else if (a.length < 5) a.push(i);
  }
  return m;
}

/** 前の本文の p 字目が、いまの本文の何字目か（わからなければ -1） */
function truth(old, now, grams, p) {
  const a = Math.max(0, p - 220);
  const b = Math.min(old.text.length, p + 260);
  const expected = (p / old.text.length) * now.text.length;
  // 珍しい 3 字の組の「ずれ」の多数決で、だいたいの場所を決める
  const votes = [];
  for (let i = a; i + 3 <= b; i++) {
    const hits = grams.get(old.text.slice(i, i + 3));
    if (hits && hits.length < 5) for (const x of hits) votes.push(x - i);
  }
  votes.sort((x, y) => x - y);
  let best = -1;
  let shift = 0;
  for (let i = 0, j = 0; i < votes.length; i++) {
    while (votes[i] - votes[j] > 90) j++;
    const s = i - j + 1 - Math.min(20, Math.abs(votes[i] + p - expected) / Math.max(400, now.text.length * 0.05));
    if (s > best) {
      best = s;
      shift = votes[(i + j) >> 1];
    }
  }
  if (best < 8) return -1;
  // そのまわりで、共通する字の並びがいちばん長くなるように 1 字ずつ対応させる
  const from = Math.max(0, a + shift - 150);
  const A = old.text.slice(a, b);
  const B = now.text.slice(from, Math.min(now.text.length, b + shift + 150));
  const w = B.length + 1;
  const D = new Uint16Array((A.length + 1) * w);
  for (let i = A.length - 1; i >= 0; i--)
    for (let j = B.length - 1; j >= 0; j--)
      D[i * w + j] = A[i] === B[j] ? D[(i + 1) * w + j + 1] + 1 : Math.max(D[(i + 1) * w + j], D[i * w + j + 1]);
  let pre = null;
  let post = null;
  for (let i = 0, j = 0; i < A.length && j < B.length; ) {
    if (A[i] === B[j]) {
      if (a + i < p) pre = [a + i, from + j];
      else {
        post = [a + i, from + j];
        break;
      }
      i++;
      j++;
    } else if (D[(i + 1) * w + j] >= D[i * w + j + 1]) i++;
    else j++;
  }
  if (!pre && !post) return -1;
  if (!post) return pre[1] + (p - pre[0]);
  if (!pre || post[0] - p <= 6) return Math.max(0, post[1] - (post[0] - p));
  return Math.round(pre[1] + ((post[1] - pre[1]) * (p - pre[0])) / (post[0] - pre[0]));
}

let failed = false;
let count = 0;
for (const id of ids) {
  let before;
  try {
    before = JSON.parse(git("show", `${ref}:src/data/works/${id}.json`)).sections;
  } catch {
    continue; // 新しく足した作品: 前の栞・付箋はない
  }
  const after = JSON.parse(fs.readFileSync(path.join(root, "src/data/works", `${id}.json`), "utf8")).sections;
  for (const kind of ["readable", "original"]) {
    const textsOf = (secs) => secs.map((s) => s[kind] ?? s.original);
    const [was, texts] = [textsOf(before), textsOf(after)];
    if (JSON.stringify(was) === JSON.stringify(texts)) continue;
    const old = flatten(was);
    const now = flatten(texts);
    const grams = gramIndex(now.text);
    const kinds = texts.map(() => kind);
    const splits = after.map((s) => s.readable_split);
    // 比べる版より後に段落を分けた章では、その前に付けたものとして試す
    const when = (si) => (before[si].readable_split ? Date.now() : 0);
    const total = was.join("\n").length;
    const runs = [true, false].map((withContext) => {
      const n = { shiori: 0, shioriOk: 0, bookmark: 0, bookmarkOk: 0, unknown: 0 };
      const misses = [];
      for (let q = 0; q < PER; q++) {
        let p = Math.floor(((q + 0.37) / PER) * Math.max(1, old.text.length - 40));
        while (p > 0 && old.li[p - 1] === old.li[p] && old.si[p - 1] === old.si[p] && NOT_AT_LINE_HEAD.test(old.text[p])) p--;
        const [si, li, pos] = [old.si[p], old.li[p], old.pos[p]];
        const lines = old.lines[si];

        const place = truth(old, now, grams, p);
        const excerpt = excerptAt(lines[li], pos);
        if (place < 0) n.unknown++;
        else if (excerpt) {
          let raw = pos;
          for (let s = 0; s < si; s++) raw += was[s].length + 1;
          for (let i = 0; i < li; i++) raw += lines[i].length + 1;
          const s = {
            workId: id, text: kind, sectionIndex: si, line: li, offset: pos, excerpt,
            lead: leadAt(lines[li], pos), ratio: Math.min(1, raw / total),
            ...(withContext && { context: contextOf(lines, li, pos, li, pos) }),
          };
          const r = locateShiori({ ...s, updatedAt: when(si) }, kinds, now.lines, splits);
          n.shiori++;
          const off = r ? Math.abs(now.indexOf(r.si, r.li, r.offset) - place) : Infinity;
          if (off <= (r && r.li === now.li[place] && r.si === now.si[place] ? SAME_LINE_OFF : 40)) n.shioriOk++;
          else misses.push(`栞「${excerpt.slice(0, 24)}」`);
        }

        // 付箋: その字のある一文
        const inLine = (i) => old.li[i] === li && old.si[i] === si;
        let a = p;
        let b = p;
        while (a > 0 && inLine(a - 1) && !/[。！？]/.test(old.text[a - 1])) a--;
        while (b + 1 < old.text.length && inLine(b + 1) && !/[。！？]/.test(old.text[b])) b++;
        if (b - a < 5) continue;
        const [ta, tb] = [truth(old, now, grams, a), truth(old, now, grams, b) + 1];
        if (ta < 0 || tb <= ta) continue;
        const range = { text: kind, startLine: li, start: old.pos[a], endLine: li, end: old.pos[b] + 1 };
        const bm = {
          id: "b", workId: id, sectionIndex: si, charOffset: range.start, excerpt: excerptOf(lines, range), range,
          note: "", createdAt: when(si), ...(withContext && { context: contextOf(lines, li, range.start, li, range.end) }),
        };
        let lo = Infinity;
        let hi = -1;
        computeBookmarkMarks(texts, kinds, rehomeBookmarks([bm], texts, kinds, splits)).forEach((m, s) =>
          m.forEach((ranges, i) =>
            ranges.forEach((r) => {
              lo = Math.min(lo, now.indexOf(s, i, r.start));
              hi = Math.max(hi, now.indexOf(s, i, r.end));
            }),
          ),
        );
        n.bookmark++;
        if ((Math.min(hi, tb) - Math.max(lo, ta)) / Math.max(hi - lo, tb - ta) >= 0.5) n.bookmarkOk++;
        else misses.push(`付箋「${bm.excerpt.slice(0, 24)}」`);
      }
      return { n, misses };
    });
    count++;
    const rate = ({ n }) => Math.min(n.shiori ? n.shioriOk / n.shiori : 1, n.bookmark ? n.bookmarkOk / n.bookmark : 1);
    const { n, misses } = rate(runs[0]) <= rate(runs[1]) ? runs[0] : runs[1];
    const low = n.shioriOk < n.shiori * PASS || n.bookmarkOk < n.bookmark * PASS;
    if (low) failed = true;
    console.log(
      `${low ? "❌" : "✅"} ${id}（${kind === "readable" ? "読みやすく" : "原文"}） 栞 ${n.shioriOk}/${n.shiori}・付箋 ${n.bookmarkOk}/${n.bookmark}` +
        (n.unknown ? `（前の文がなくなった所 ${n.unknown}）` : "") +
        (misses.length ? ` 戻らない例: ${misses.slice(0, 3).join(" ")}` : ""),
    );
  }
}
console.log(count ? `${count} 件の本文を点検しました` : "変わった本文はありません");
process.exit(failed ? 1 : 0);
