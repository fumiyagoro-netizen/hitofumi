import type { Metadata } from "next";
import { getThemeShelfBriefs, getAllWorkBriefs, getAllAuthorBriefs, getOpeningBriefs, getAllPunchlineBriefs } from "@/lib/data";
import { dateSeed, seededShuffle } from "@/lib/shuffle";
import HomeView from "@/components/HomeView";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function Home() {
  // 全作品・全一文を画面に渡すので、あらすじ・一文の背景などの長い文を省いた軽いデータを使う
  const shelves = getThemeShelfBriefs();
  const works = getAllWorkBriefs();
  const authors = getAllAuthorBriefs();
  const openings = getOpeningBriefs();

  // Pre-compute default "today" punchlines server-side (for no-history users)
  const seed = dateSeed();
  const allPunchlines = getAllPunchlineBriefs();
  // 書きだしのひとふみは「今日のひとふみ」（ヒーロー含む）から除外
  const nonOpenings = allPunchlines.filter(pl => pl.position !== "冒頭");
  const shuffled = seededShuffle(nonOpenings, seed);
  // 著者が重複しないように選択（1著者1パンチライン）
  const defaultToday: typeof allPunchlines = [];
  const usedAuthors = new Set<string>();
  const usedWorks = new Set<string>();
  for (const pl of shuffled) {
    if (usedAuthors.has(pl.work.author)) continue;
    if (usedWorks.has(pl.work.work_id)) continue;
    usedAuthors.add(pl.work.author);
    usedWorks.add(pl.work.work_id);
    defaultToday.push(pl);
    if (defaultToday.length >= 9) break;
  }
  // 書きだしも著者重複なし
  const shuffledOpenings = seededShuffle(openings, seed + 7);
  const defaultOpenings: typeof openings = [];
  const usedOpeningAuthors = new Set<string>();
  for (const op of shuffledOpenings) {
    if (usedOpeningAuthors.has(op.work.author)) continue;
    usedOpeningAuthors.add(op.work.author);
    defaultOpenings.push(op);
    if (defaultOpenings.length >= 8) break;
  }

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "ひとふみ",
    alternateName: "一文から始まる読書体験",
    url: "https://hitofumi.jp",
    description:
      "名作文学の心に刺さる一文（ひとふみ）から始まる、新しい読書体験。太宰治・夏目漱石・芥川龍之介など80以上の名作を無料で読める。",
    inLanguage: "ja",
    potentialAction: {
      "@type": "SearchAction",
      target: "https://hitofumi.jp/search?q={search_term_string}",
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
      <JsonLd data={websiteJsonLd} />
      <HomeView
        shelves={shelves}
        works={works}
        allPunchlines={allPunchlines}
        authors={authors}
        openings={openings}
        defaultToday={defaultToday}
        defaultOpenings={defaultOpenings}
      />
    </>
  );
}
