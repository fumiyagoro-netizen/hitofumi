/** トップページの選び方のうち、サーバーと画面の両方で使うもの */
import type { FeedItem } from "@/types/content";

/** 読む時間の区切り。作品の行に出る読む時間（分）で分ける。max までが入る。name は読み上げ用 */
export const TIME_TABS = [
  { key: "5m", name: "5分まで", max: 5, note: "5分以内で読み終える短い作品" },
  { key: "10m", name: "10分まで", max: 10, note: "5〜10分で読める短い作品" },
  { key: "30m", name: "30分まで", max: 30, note: "10〜30分で読める作品" },
  { key: "1h", name: "1時間まで", max: 60, note: "30分〜1時間で読める作品" },
  { key: "2h", name: "2時間まで", max: 120, note: "1〜2時間で読める作品" },
  { key: "2h〜", name: "2時間以上", max: Infinity, note: "2時間以上かけて読む長い作品" },
] as const;
export type TimeTabKey = (typeof TIME_TABS)[number]["key"];

/** 同じ作者が重ならないように、先のものから limit 個 */
export function uniqueByAuthor(items: FeedItem[], limit: number): FeedItem[] {
  const used = new Set<string>();
  const result: FeedItem[] = [];
  for (const item of items) {
    if (used.has(item.work.author)) continue;
    used.add(item.work.author);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

/** 足りない分を、同じ作者が重ならないように rest の先のものから足す */
export function fillByAuthor(items: FeedItem[], rest: FeedItem[], limit: number): FeedItem[] {
  return uniqueByAuthor([...items, ...rest], limit);
}
