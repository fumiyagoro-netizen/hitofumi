/**
 * 日付ベースのシード付きシャッフル。
 * 同じ日なら同じ並び、日が変われば違う並びになる。
 */

/** 日本時間の今日を、20261229 のような数にする（サーバーの時計は世界標準時なので、9時間足して読む） */
export function dateSeed(): number {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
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
