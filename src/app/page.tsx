import { getAutoShelves, getAllWorks, getAllAuthors, getOpeningSentences, getWorksByCharRange, getAllPunchlines } from "@/lib/data";
import { dateSeed, seededShuffle } from "@/lib/shuffle";
import HomeView from "@/components/HomeView";
import JsonLd from "@/components/JsonLd";

export default function Home() {
  const shelves = getAutoShelves();
  const works = getAllWorks();
  const authors = getAllAuthors();
  const openings = getOpeningSentences();
  const shortWorks = getWorksByCharRange(0, 2500);
  const mediumWorks = getWorksByCharRange(2501, 8000);

  // Pre-compute default "today" punchlines server-side (for no-history users)
  const seed = dateSeed();
  const allPunchlines = getAllPunchlines();
  const shuffled = seededShuffle(allPunchlines, seed);
  const seen = new Set<string>();
  const defaultToday: typeof allPunchlines = [];
  for (const pl of shuffled) {
    if (!seen.has(pl.work.work_id)) {
      seen.add(pl.work.work_id);
      defaultToday.push(pl);
    }
    if (defaultToday.length >= 9) break;
  }
  const defaultOpenings = seededShuffle(openings, seed + 7).slice(0, 8);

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
        authors={authors}
        openings={openings}
        shortWorks={shortWorks}
        mediumWorks={mediumWorks}
        defaultToday={defaultToday}
        defaultOpenings={defaultOpenings}
      />
    </>
  );
}
