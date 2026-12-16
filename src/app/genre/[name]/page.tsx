import type { Metadata } from "next";
import { getWorksByGenre, getGenreSummary, getAllWorkBriefs } from "@/lib/data";
import GenreDetailView from "./GenreDetailView";
import JsonLd from "@/components/JsonLd";

const genreDescriptions: Record<string, string> = {
  "小説": "太宰治・夏目漱石・芥川龍之介など、日本を代表する小説家の名作を全文無料で読める。",
  "童話": "宮沢賢治・新美南吉など、子どもから大人まで心に響く童話を全文無料で読める。",
  "エッセイ": "寺田寅彦・九鬼周造など、知的で味わい深いエッセイ・随筆を全文無料で読める。",
  "評論・思想": "福沢諭吉・内村鑑三など、日本の知の巨人たちの思想書を全文無料で読める。",
  "詩・短歌・俳句": "中原中也・宮沢賢治・与謝野晶子・石川啄木など、日本を代表する詩人・歌人の珠玉の作品を無料で読める。",
  "戯曲": "倉田百三など、日本文学史に残る戯曲を全文無料で読める。",
};

export function generateStaticParams() {
  const genres = getGenreSummary();
  return genres.map((g) => ({ name: g.genre }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name } = await params;
  const genre = decodeURIComponent(name);
  const works = getWorksByGenre(genre);
  const desc = genreDescriptions[genre] || `${genre}の名作文学を全文無料で読める。`;

  return {
    title: `${genre}の名作一覧 — ${works.length}作品が無料で読める`,
    description: desc,
    alternates: {
      canonical: `/genre/${genre}`,
    },
  };
}

export default async function GenreDetailPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  const genre = decodeURIComponent(name);
  const works = getWorksByGenre(genre);
  const summary = getGenreSummary().find((g) => g.genre === genre);
  const color = summary?.color || "#aaa";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${genre}の名作一覧`,
    description: genreDescriptions[genre] || `${genre}の名作文学`,
    url: `https://hitofumi.jp/genre/${genre}`,
    numberOfItems: works.length,
    isPartOf: {
      "@type": "WebSite",
      name: "ひとふみ",
      url: "https://hitofumi.jp",
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <GenreDetailView genre={genre} works={getAllWorkBriefs().filter((w) => w.genre === genre)} color={color} />
    </>
  );
}
