import type { Metadata } from "next";
import { getHomeData } from "@/lib/home";
import HomeView from "@/components/HomeView";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

/** 今日の一文などが日ごとに変わるので、1時間ごとに作り直す */
export const revalidate = 3600;

export default function Home() {
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "ひとふみ",
    alternateName: "一文から始まる読書体験",
    url: "https://hitofumi.jp",
    description:
      "名作文学の心に刺さる一文（ひとふみ）から始まる、新しい読書体験。太宰治・夏目漱石・芥川龍之介などの名作を無料で読める。",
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
      <HomeView {...getHomeData()} />
    </>
  );
}
