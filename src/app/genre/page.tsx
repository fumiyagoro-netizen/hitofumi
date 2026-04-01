import type { Metadata } from "next";
import { getGenreSummary } from "@/lib/data";
import GenreIndexView from "./GenreIndexView";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "ジャンルで探す — 小説・童話・エッセイ・詩・評論・戯曲",
  description:
    "名作文学をジャンル別に探せる。小説・童話・エッセイ・評論思想・詩・戯曲、それぞれのジャンルの代表作をあらすじ・名言つきで無料で読める。",
  alternates: {
    canonical: "/genre",
  },
};

export default function GenrePage() {
  const genres = getGenreSummary();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "ジャンルで探す",
    description: "名作文学をジャンル別に探せる",
    url: "https://hitofumi.jp/genre",
    isPartOf: {
      "@type": "WebSite",
      name: "ひとふみ",
      url: "https://hitofumi.jp",
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <GenreIndexView genres={genres} />
    </>
  );
}
