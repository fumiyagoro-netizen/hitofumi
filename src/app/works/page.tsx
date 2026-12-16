import type { Metadata } from "next";
import { getAllWorkBriefs } from "@/lib/data";
import WorksListView from "./WorksListView";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "作品一覧 — 名作文学150作品以上の名言・全文が無料で読める",
  description:
    "太宰治・夏目漱石・芥川龍之介など、名作文学150作品以上を全文無料で読める。名言・格言・名文集つき。小説・童話・エッセイ・詩を著者名・年代・ジャンルで探せる。",
  alternates: {
    canonical: "/works",
  },
};

export default function WorksPage() {
  const works = getAllWorkBriefs();

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "作品一覧",
    description: "名作文学80作品以上の全文・あらすじ・名言が読める",
    url: "https://hitofumi.jp/works",
    numberOfItems: works.length,
    isPartOf: {
      "@type": "WebSite",
      name: "ひとふみ",
      url: "https://hitofumi.jp",
    },
  };

  return (
    <>
      <JsonLd data={collectionJsonLd} />
      <WorksListView works={works} />
    </>
  );
}
