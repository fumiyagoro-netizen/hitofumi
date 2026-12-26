/**
 * 「読みやすく」の長い段落を分けた章で、分ける前に付けた栞・付箋の「何行目の何字目」を、いまの本文での位置に読み替える。
 * 分けて増えた行の番号（ReadableSplit）は、作品のデータの章ごとに持つ。
 */
import type { ReadableSplit } from "@/types/content";

export interface SplitPos {
  li: number;
  offset: number;
  /** 分ける前の同じ段落の、いちばん後ろの行 */
  last: number;
}

/** いまの li 行目が、分ける前の何行目だったか */
export function lineBeforeSplit(split: ReadableSplit, li: number): number {
  return li - split.lines.filter((added) => added <= li).length;
}

/**
 * 分ける前の li 行目の offset 字目が、いまの lines のどこか。
 * end なら範囲の終わり（その字を含まない位置）なので、分け目ちょうどのときは前の行の終わりにする
 */
export function afterSplit(split: ReadableSplit, lines: string[], li: number, offset: number, end = false): SplitPos {
  let first = li;
  for (const added of split.lines) {
    if (added > first) break;
    first++;
  }
  const added = new Set(split.lines);
  let last = first;
  while (added.has(last + 1)) last++;
  let at = first;
  let rest = offset;
  while (at < last && (end ? rest > lines[at].length : rest >= lines[at].length)) {
    rest -= lines[at].length;
    at++;
    while (at < last && !lines[at]) at++; // 分け目に足した空の行
  }
  return { li: at, offset: Math.min(rest, lines[at]?.length ?? 0), last };
}
