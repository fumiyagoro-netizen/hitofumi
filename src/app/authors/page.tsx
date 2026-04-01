import type { Metadata } from "next";
import { getAllAuthors } from "@/lib/data";
import AuthorsListView from "./AuthorsListView";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "作者一覧 — 太宰治・夏目漱石・芥川龍之介など40名以上",
  description:
    "太宰治・夏目漱石・芥川龍之介・宮沢賢治など40名以上の作家プロフィールと作品一覧。代表作・名言・全文が読める。五十音順・作品数順で探せる。",
  alternates: {
    canonical: "/authors",
  },
};

export default function AuthorsPage() {
  const authors = getAllAuthors();

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "作者一覧",
    description: "40名以上の作家プロフィールと作品一覧",
    url: "https://hitofumi.jp/authors",
    numberOfItems: authors.length,
    isPartOf: {
      "@type": "WebSite",
      name: "ひとふみ",
      url: "https://hitofumi.jp",
    },
  };

  return (
    <>
      <JsonLd data={collectionJsonLd} />
      <AuthorsListView authors={authors} />
    </>
  );
}
