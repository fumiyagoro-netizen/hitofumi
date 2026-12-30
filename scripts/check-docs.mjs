/**
 * 仕様書や決まりの文書が、いまのサイトと合っているかの点検。
 *   node scripts/check-docs.mjs
 *
 * 見るもの:
 * 1. 文書に出てくる名前が、いまもあるか（`src/…` などのファイル、`node scripts/…` の道具、`WorkSummaryView` のような部品や関数）
 * 2. いまあるものが、仕様書に載っているか（ページ、作品ページの区画、src/data のファイルと欄、scripts の点検の道具、読者の端末に保存する物の名前）
 *
 * 文の中身が正しいかまでは見ない。ページや部品を足した・消したのに、文書を直し忘れたときに気づくためのもの。
 * 1つでもあれば、終わりの番号を 1 にして終わる。
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "docs/SPEC.md";
const DOCS = [SPEC, "docs/WRITING.md", "docs/PUNCHLINE_RULES.md", "docs/GENJI_WORDS.md", "CLAUDE.md", "README.md"].filter((f) => fs.existsSync(path.join(ROOT, f)));
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

/** フォルダの中のファイルを全部（ROOT からの道で） */
function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    return e.isDirectory() ? walk(p) : [p];
  });
}

const files = ["src", "scripts", "public", "docs"].flatMap(walk);
const code = files
  .filter((f) => /\.(ts|tsx|mjs|js|css)$/.test(f) && f !== "scripts/check-docs.mjs")
  .map(read)
  .join("\n");
const words = new Set(code.match(/[A-Za-z_$][\w$]*/g));
const names = new Set(files.map((f) => path.basename(f)));
/** 作品のデータの中だけにある欄の名（`display_genre` など） */
let dataText;
const isDataKey = (name) => (dataText ??= files.filter((f) => /^src\/data\/.*\.json$/.test(f)).map(read).join("\n")).includes(`"${name}":`);

const problems = [];

// 1. 文書に出てくる名前
/** `src/data/guides/<work_id>.json` や `scripts/*.mjs` のような書き方に合うファイルがあるか */
function exists(p) {
  const bare = p.replace(/[#:].*$/, "").replace(/\/$/, "");
  if (/[<*{]/.test(bare)) {
    const re = new RegExp(
      "^" +
        bare
          .split(/(<[^>]+>|\*+|\{[^}]+\})/)
          .map((s) => {
            if (/^<|^\*/.test(s)) return "[^/]+";
            if (/^\{/.test(s)) return `(?:${s.slice(1, -1).split(",").map((x) => x.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`;
            return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          })
          .join("") +
        "(?:/|$)",
    );
    return files.some((f) => re.test(f));
  }
  return fs.existsSync(path.join(ROOT, bare));
}

for (const doc of DOCS) {
  read(doc)
    .split("\n")
    .forEach((line, i) => {
      const at = `${doc}:${i + 1}`;
      const spans = [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
      const text = spans.length ? spans : /^\s*(node|sh|npm|npx|ANTHROPIC)/.test(line) ? [line] : [];
      for (const s of text) {
        for (const m of s.matchAll(/(?<![\w/.@-])((?:src|scripts|public|docs)\/[^\s`"'、。（）()]+)/g)) {
          if (!exists(m[1])) problems.push(`${at} ファイルがない: ${m[1]}`);
        }
        // `sw.js` のような、道のないファイル名。道具が作業中に作る物（`config.json`）は、道具の中に名前があればよい
        if (/^[\w.-]+\.(ts|tsx|mjs|js|css|json|html)$/.test(s) && !names.has(s) && !code.includes(s) && !fs.existsSync(path.join(ROOT, s))) problems.push(`${at} ファイルがない: ${s}`);
        // `WorkSummaryView`・`getAllWorks()`・`readable_split` のような名前
        const name = s.match(/^([A-Za-z_$][\w$]*)(?:\(.*\))?$/)?.[1];
        if (name && /[a-z][A-Z]|_[a-z]|\($/.test(s.slice(0, name.length + 1)) && !words.has(name) && !isDataKey(name)) problems.push(`${at} コードにない名前: ${name}`);
      }
    });
}

// 2. 仕様書に載っていないもの
const spec = read(SPEC);
const missing = (label, list) => {
  for (const x of new Set(list)) if (!spec.includes(x)) problems.push(`${SPEC} に載っていない${label}: ${x}`);
};
missing(
  "ページ",
  files.filter((f) => /^src\/app\/.*(page\.tsx|route\.ts)$/.test(f)).map((f) => f.replace(/^src\/app/, "").replace(/\/(page\.tsx|route\.ts)$/, "") || "/"),
);
missing(
  "データ",
  [...new Set(files.filter((f) => f.startsWith("src/data/")).map((f) => f.split("/")[2]))],
);
missing(
  "点検の道具",
  files.filter((f) => /^scripts\/(check|validate|sync|update)-[^/]+\.mjs$/.test(f)).map((f) => path.basename(f)),
);
missing(
  "作品ページの区画",
  [...read("src/app/work/[id]/WorkSummaryView.tsx").matchAll(/\{ id: "([a-z]+)", label: "/g)].map((m) => `\`#${m[1]}\``),
);
/** src/data のファイルの形。型に欄を足したら、仕様書の「データ」にも書く */
const types = read("src/types/content.ts");
missing(
  "データの欄",
  ["Punchline", "ReadableSplit", "Section", "WorkMeta", "Work", "WorkGuide", "WorkAnswers", "AuthorInfo", "WorkOpening"].flatMap((name) => {
    const body = types.match(new RegExp(`export interface ${name}\\b[^{]*\\{([\\s\\S]*?)\\n\\}`))?.[1];
    if (!body) return [`（型 ${name} が見つからない）`];
    return [...body.matchAll(/^  (\w+)\??:/gm)].map((m) => `\`${m[1]}\``);
  }),
);
const storage = read("src/lib/storage.ts");
missing(
  "読者の端末に保存する物",
  [...new Set([...storage.matchAll(/setItem\("([^"]+)"/g)].map((m) => m[1]))].map((k) => `\`${k}\``),
);

if (problems.length) {
  console.log(problems.map((p) => `✗ ${p}`).join("\n"));
  console.log(`\n文書: 直す所 ${problems.length} 件`);
  process.exit(1);
}
console.log(`文書 ${DOCS.length} つを点検: 問題なし`);
