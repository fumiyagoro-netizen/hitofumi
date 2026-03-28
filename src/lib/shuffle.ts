/**
 * 日付ベースのシード付きシャッフル。
 * 同じ日なら同じ並び、日が変われば違う並びになる。
 */

export function dateSeed(offset = 0): number {
  const d = new Date();
  return parseInt(
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate() + offset).padStart(2, "0")}`,
    10,
  );
}

export function seededShuffle<T>(arr: T[], seed: number): T[] {
  if (arr.length <= 1) return [...arr];
  const result = [...arr];
  let s = seed;
  for (let i = result.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** 完全ランダムシャッフル */
export function randomShuffle<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
