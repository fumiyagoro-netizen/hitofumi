import type { Metadata } from "next";
import { getAllAuthorBriefs } from "@/lib/data";
import AuthorsListView from "./AuthorsListView";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "作者一覧・名言集 — 太宰治・夏目漱石・芥川龍之介など50名以上",
  description:
    "太宰治・夏目漱石・芥川龍之介・宮沢賢治など50名以上の作家の名言・格言・名文集とプロフィール。代表作の全文が読める。五十音順・作品数順で探せる。",
  alternates: {
    canonical: "/authors",
  },
};

export default function AuthorsPage() {
  const authors = getAllAuthorBriefs();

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
