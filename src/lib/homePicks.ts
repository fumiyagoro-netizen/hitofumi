/** トップページの選び方のうち、サーバーと画面の両方で使うもの */
import type { FeedItem } from "@/types/content";

/** 読む時間の区切り。作品の行に出る読む時間（分）で分ける。max までが入る */
export const TIME_TABS = [
  { key: "5", value: "5", unit: "分", max: 6, note: "5分ほどで読み終える短い作品" },
  { key: "20", value: "20", unit: "分", max: 20, note: "20分までで読める短編" },
  { key: "40", value: "40", unit: "分", max: 40, note: "20〜40分で読める作品" },
  { key: "60", value: "60", unit: "分", max: 60, note: "40分〜1時間で読める作品" },
  { key: "60+", value: "60", unit: "分以上", max: Infinity, note: "1時間以上かけて読む長い作品" },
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
