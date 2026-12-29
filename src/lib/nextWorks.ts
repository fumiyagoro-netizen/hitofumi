import "server-only";
import type { NextList, WorkMeta } from "@/types/content";
import { getAllWorks, toWorkRow } from "@/lib/data";

/** 読み終わりに出す一覧ひとつの数 */
const COUNT = 4;

/** 帖ごとに分けて載せている作品。ほかの作品の読み終わりには、最初の帖だけを出す */
const isGenji = (id: string) => id.startsWith("genji_");
const FIRST_CHAPTER = "genji_01";

/**
 * 同じジャンルの、ほかの作者の作品。
 * テーマ（タグ）が重なり、読む時間が近いものを選ぶ。1人の作者からは1作だけ。
 * 何度も選ばれた作品は少しずつ後ろへ回し、どの作品の読み終わりにも同じ顔ぶれが並ばないようにする。
 */
function pickByGenre(works: WorkMeta[]): Map<string, WorkMeta[]> {
  const shown = new Map<string, number>();
  const picks = new Map<string, WorkMeta[]>();
  for (const work of works) {
    const tags = new Set(work.tags);
    const ranked = works
      .filter((w) => w.genre === work.genre && w.author !== work.author && (!isGenji(w.work_id) || w.work_id === FIRST_CHAPTER))
      .map((w) => ({
        w,
        score:
          (w.tags ?? []).filter((t) => tags.has(t)).length -
          Math.abs(Math.log2(w.reading_time_min / work.reading_time_min)) -
          (shown.get(w.work_id) ?? 0) * 0.1,
      }))
      .sort((a, b) => b.score - a.score);
    const authors = new Set<string>();
    const picked = ranked
      .filter(({ w }) => !authors.has(w.author) && authors.add(w.author))
      .slice(0, COUNT)
      .map(({ w }) => w);
    for (const w of picked) shown.set(w.work_id, (shown.get(w.work_id) ?? 0) + 1);
    picks.set(work.work_id, picked);
  }
  return picks;
}

/** 同じ作者の作品。一覧でこの作品の次にあるものから順に（『源氏物語』なら、次の帖から） */
function pickByAuthor(works: WorkMeta[], work: WorkMeta): WorkMeta[] {
  const same = works.filter((w) => w.author === work.author);
  const at = same.findIndex((w) => w.work_id === work.work_id);
  return [...same.slice(at + 1), ...same.slice(0, at)].slice(0, COUNT);
}

let byGenre: Map<string, WorkMeta[]> | null = null;

/** 読み終わりに出す「ほかの作品」 */
export function getNextLists(work: WorkMeta): NextList[] {
  const works = getAllWorks();
  byGenre ??= pickByGenre(works);
  const lists: NextList[] = [
    {
      key: "author",
      title: isGenji(work.work_id) ? "『源氏物語』のほかの帖" : `${work.author}のほかの作品`,
      href: `/author/${encodeURIComponent(work.author)}`,
      works: pickByAuthor(works, work).map(toWorkRow),
    },
    {
      key: "genre",
      title: `${work.genre}のほかの作品`,
      href: `/genre/${encodeURIComponent(work.genre)}`,
      works: (byGenre.get(work.work_id) ?? []).map(toWorkRow),
    },
  ];
  return lists.filter((list) => list.works.length > 0);
}
