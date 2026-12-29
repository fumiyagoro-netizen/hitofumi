import type { MetadataRoute } from "next";
import { getAllWorks, getAllPunchlines, getAllAuthors, getGenreSummary, getOpeningSentences } from "@/lib/data";
import updated from "@/data/updated.json";

/**
 * 直した日（lastModified）は、中身が本当に変わった日だけを書く。
 * ファイルの日付は公開のたびに新しくなるので使わない（全ページが「今日直した」になり、Google が日付を信用しなくなる）。
 * 日付は scripts/update-dates.mjs が src/data/updated.json に書く。
 */
type Dates = Record<string, string[] | undefined>;
const DATES = updated as unknown as { work: Dates; read: Dates; guide: Dates; punchline: Dates };

/** ページの作りそのものを変えた日（中身の日付がこれより古くても、この日に変わっている） */
const DESIGN_CHANGED = "2026-12-12";
const READ_PAGE_CHANGED = "2026-12-25";
/** 作品ページに、書きだしを載せた日 */
const WORK_PAGE_CHANGED = "2026-12-29";
/** 一文のページに、一文の背景を載せた日 */
const PUNCHLINE_PAGE_CHANGED = "2026-12-29";
/** 一覧のページ（トップ・作品・作者・ジャンル）の題と説明から作品数を外した日 */
const LIST_PAGE_CHANGED = "2026-12-29";

const latest = (...dates: (string | undefined)[]) => dates.reduce<string>((a, b) => (b && b > a ? b : a), DESIGN_CHANGED);

const workDate = (id: string) => latest(DATES.work[id]?.[0], DATES.guide[id]?.[0]);

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://hitofumi.jp";
  const works = getAllWorks();
  const latestDate = latest(...works.map((w) => workDate(w.work_id)));
  /** 作品を並べるページ（作家・ジャンル）は、載せている作品の中でいちばん新しい日 */
  const datesOf = (list: { work_id: string }[]) => latest(...list.map((w) => workDate(w.work_id)));

  const openingDates = getOpeningSentences().map((p) => DATES.punchline[p.id]?.[0]);

  // 静的ページ
  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: latest(latestDate, LIST_PAGE_CHANGED) },
    { url: `${baseUrl}/works`, lastModified: latest(latestDate, LIST_PAGE_CHANGED) },
    { url: `${baseUrl}/authors`, lastModified: latest(latestDate, LIST_PAGE_CHANGED) },
    { url: `${baseUrl}/openings`, lastModified: latest(...openingDates) },
    { url: `${baseUrl}/search`, lastModified: DESIGN_CHANGED },
    { url: `${baseUrl}/genre`, lastModified: latestDate },
  ];

  // ジャンルページ
  const genrePages: MetadataRoute.Sitemap = getGenreSummary().map((g) => ({
    url: `${baseUrl}/genre/${encodeURIComponent(g.genre)}`,
    lastModified: latest(datesOf(works.filter((w) => w.genre === g.genre)), LIST_PAGE_CHANGED),
  }));

  // 作品ページ
  const workPages: MetadataRoute.Sitemap = works.map((w) => ({
    url: `${baseUrl}/work/${w.work_id}`,
    lastModified: latest(workDate(w.work_id), WORK_PAGE_CHANGED),
  }));

  // 全文を読むページ
  const readPages: MetadataRoute.Sitemap = works.map((w) => ({
    url: `${baseUrl}/work/${w.work_id}/read`,
    lastModified: latest(DATES.read[w.work_id]?.[0], READ_PAGE_CHANGED),
  }));

  // 著者ページ + 名言ページ
  const authorPages: MetadataRoute.Sitemap = getAllAuthors().flatMap((a) => {
    const lastModified = datesOf(works.filter((w) => w.author === a.name));
    const url = `${baseUrl}/author/${encodeURIComponent(a.name)}`;
    return [
      { url, lastModified },
      { url: `${url}/meigen`, lastModified },
    ];
  });

  // ひとふみページ（一文の背景のページは検索に出さないので載せない）
  const punchlinePages: MetadataRoute.Sitemap = getAllPunchlines().map((p) => {
    const workId = p.id.replace(/-\d+$/, "").replace(/-opening$/, "");
    return {
      url: `${baseUrl}/punchline/${p.id}`,
      // 手で選んでいない書きだしの一文には自分の日付がないので、作品の日付を使う
      lastModified: latest(DATES.punchline[p.id]?.[0] ?? DATES.work[workId]?.[0], PUNCHLINE_PAGE_CHANGED),
    };
  });

  return [...staticPages, ...genrePages, ...workPages, ...readPages, ...authorPages, ...punchlinePages];
}
