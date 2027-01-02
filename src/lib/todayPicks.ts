import type { FeedItem } from "@/types/content";
import { dateSeed } from "@/lib/shuffle";

const KEY = "hitofumi:todayPicks";

type Saved = { day: number; today?: string[]; openings?: string[] };

function load(day: number): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    return saved?.day === day ? saved : { day };
  } catch {
    return { day };
  }
}

/** 今日の一文を、今日もう見せたか */
export function wasShownToday(): boolean {
  return (load(dateSeed()).today?.length ?? 0) > 0;
}

/**
 * その日に最初に選んだ一文を、日が変わるまで出しつづける。
 * 毎回選び直すと、「今日の一文」を開いて戻っただけで、別の一文に入れ替わってしまう。
 */
export function keepForToday(list: "today" | "openings", pool: FeedItem[], pick: () => FeedItem[]): FeedItem[] {
  const saved = load(dateSeed());
  const ids = saved[list];
  if (Array.isArray(ids) && ids.length > 0) {
    const byId = new Map(pool.map((item) => [item.punchline.id, item]));
    const kept = ids.map((id) => byId.get(id)).filter((item) => item !== undefined);
    if (kept.length === ids.length) return kept;
  }
  const picked = pick();
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...saved, [list]: picked.map((item) => item.punchline.id) }));
  } catch {
    // 空きがないときは、これまでどおり開くたびに選ぶ
  }
  return picked;
}
