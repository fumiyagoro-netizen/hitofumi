/**
 * 点検の道具に渡す、前の版と作品の名前の読み取り。
 * 打ちまちがいをそのまま通すと、何も見ないまま「問題なし」と出る。知らない版・知らない作品なら、ここで止める。
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const stop = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};

/** `--ref <版>` を抜き出す（args からも消す）。渡されなければ HEAD */
export function takeRef(args) {
  const at = args.indexOf("--ref");
  const ref = at >= 0 ? args.splice(at, 2)[1] : "HEAD";
  if (!ref) stop("--ref のあとに、前の版（origin/main など）を書く");
  return mustBeRef(ref);
}

/** Git にある版か */
export function mustBeRef(ref) {
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { cwd: root, stdio: "ignore" });
  } catch {
    stop(`前の版が見つからない: ${ref}`);
  }
  return ref;
}

/** 作品の id か（1つでもちがえば止める） */
export function mustBeWorks(ids) {
  const unknown = ids.filter((id) => !/^[\w-]+$/.test(id) || !fs.existsSync(path.join(root, "src/data/works", `${id}.json`)));
  if (unknown.length) stop(`作品がない: ${unknown.join(" ")}（前の版を渡すときは --ref <版>）`);
  return ids;
}
