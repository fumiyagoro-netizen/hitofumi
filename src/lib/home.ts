import "server-only";
import type { Genre, HomeData } from "@/types/content";
import { getAllAuthors, getAllPunchlines, getAllWorkBriefs, getThemeShelves, toFeedItem, toWorkRow } from "@/lib/data";
import { dateSeed, seededShuffle } from "@/lib/shuffle";
import { TIME_TABS, uniqueByAuthor } from "@/lib/homePicks";

/** トップに出す新しい作品の数 */
const NEW_WORKS_COUNT = 6;
/** トップに出す作家の数 */
const AUTHORS_COUNT = 16;
/** 一覧ひとつに出す数 */
const LIST_COUNT = 8;

/**
 * トップページに出す分だけを、その日の並びで選ぶ。
 * 全作品・全一文を画面に渡すと、開くたびに端末が大きなデータを読むことになる。
 * 履歴のある人に合わせた一文は、画面の側が /data/feed.json を読んでから選び直す。
 */
export function getHomeData(): HomeData {
  const seed = dateSeed();
  const works = getAllWorkBriefs();
  const all = getAllPunchlines().map(toFeedItem);
  // 書きだしの一文は「今日」には入れない
  const nonOpenings = all.filter((p) => p.punchline.position !== "冒頭");
  const openings = all.filter((p) => p.punchline.id.endsWith("-opening"));

  const today = uniqueByAuthor(seededShuffle(nonOpenings, seed), LIST_COUNT + 1);
  const shelves = getThemeShelves().map((shelf, i) => ({
    title: shelf.title,
    items: uniqueByAuthor(seededShuffle(shelf.punchlines.map(toFeedItem), seed + 101 + i * 13), LIST_COUNT),
  }));

  const genreCounts: Partial<Record<Genre, number>> = {};
  for (const w of works) genreCounts[w.genre] = (genreCounts[w.genre] ?? 0) + 1;

  return {
    day: seed,
    today,
    openings: uniqueByAuthor(seededShuffle(openings, seed + 7), LIST_COUNT),
    shelves,
    // 作品一覧のうしろほど新しい
    newWorks: works.slice(-NEW_WORKS_COUNT).reverse().map(toWorkRow),
    worksByTime: TIME_TABS.map((tab, i) => {
      const min = i === 0 ? 0 : TIME_TABS[i - 1].max;
      const inRange = works.filter((w) => w.reading_time_min > min && w.reading_time_min <= tab.max);
      const authors = new Set<string>();
      return seededShuffle(inRange, seed + 41 + i * 12)
        .filter((w) => !authors.has(w.author) && authors.add(w.author))
        .slice(0, LIST_COUNT)
        .map(toWorkRow);
    }),
    authors: seededShuffle(getAllAuthors(), seed + 31)
      .slice(0, AUTHORS_COUNT)
      .map((a) => ({ name: a.name, image: a.info?.image, count: a.works.length })),
    genreCounts,
  };
}
