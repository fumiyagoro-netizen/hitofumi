/**
 * 作品の字数（char_count）と読む時間（reading_time_min）を、もとの本文から数え直して書く。
 *   node scripts/update-counts.mjs            数え直して、ちがう所だけ書きかえる
 *   node scripts/update-counts.mjs --check    見るだけ（ちがえば終わりの番号を 1 にする）
 *
 * 字数は、ルビの読みと空白を除いたもの。読む時間は、1分に400字と見る（1分より短くしない）。
 * 作品を足す道具（add-work.mjs）と同じ数え方。もとの本文を直したら流す。
 */
import fs from "node:fs";
import path from "node:path";
import { counts } from "./lib/work-checks.mjs";

const dir = path.resolve(import.meta.dirname, "../src/data/works");
const [mode] = process.argv.slice(2);
if (mode && mode !== "--check") {
  console.error(`✗ 知らない言葉: ${mode}（使えるのは --check だけ）`);
  process.exit(1);
}

let changed = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const file = path.join(dir, f);
  const raw = fs.readFileSync(file, "utf8");
  const work = JSON.parse(raw);
  const want = counts(work.sections.map((s) => s.original));
  const keys = Object.keys(want).filter((k) => work[k] !== want[k]);
  if (!keys.length) continue;
  changed++;
  console.log(`${work.work_id} ${keys.map((k) => `${k} ${work[k]} → ${want[k]}`).join("、")}`);
  if (mode === "--check") continue;
  // ほかの行の字下げを変えないように、その数字だけを置きかえる
  let text = raw;
  for (const k of keys) {
    const re = new RegExp(`^(\\s*"${k}": )\\d+`, "gm");
    if ((text.match(re) ?? []).length !== 1) throw new Error(`${f}: ${k} が1か所でない`);
    text = text.replace(re, `$1${want[k]}`);
  }
  fs.writeFileSync(file, text);
}
console.log(mode === "--check" ? (changed ? `❌ 字数と時間がちがう作品 ${changed}（node scripts/update-counts.mjs を流す）` : "字数と時間 OK") : `書きかえた作品 ${changed}`);
if (mode === "--check" && changed) process.exitCode = 1;
