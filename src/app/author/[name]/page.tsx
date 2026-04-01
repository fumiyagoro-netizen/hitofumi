import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllAuthors, getAuthorInfo } from "@/lib/data";
import AuthorDetailView from "./AuthorDetailView";
import JsonLd from "@/components/JsonLd";

interface Props {
  params: Promise<{ name: string }>;
}

export function generateStaticParams() {
  return getAllAuthors().map((a) => ({ name: a.name }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name: rawName } = await params;
  const name = decodeURIComponent(rawName);
  const authors = getAllAuthors();
  const entry = authors.find((a) => a.name === name);
  if (!entry) return { title: "作者が見つかりません" };

  const info = getAuthorInfo(name);
  const workTitles = entry.works.slice(0, 3).map((w) => `『${w.title}』`).join("");
  const title = `${name}の作品一覧・名言 — ${workTitles}が読める`;
  const description = info
    ? `${info.description.slice(0, 100)} ${name}の代表作${workTitles}など${entry.works.length}作品の全文・名言が読める。`
    : `${name}の作品${entry.works.length}点の全文・名言が読める。`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      url: `/author/${encodeURIComponent(name)}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `/author/${encodeURIComponent(name)}`,
    },
  };
}

export default async function AuthorPage({ params }: Props) {
  const { name: rawName } = await params;
  const name = decodeURIComponent(rawName);
  const authors = getAllAuthors();
  const entry = authors.find((a) => a.name === name);
  if (!entry) notFound();

  const info = getAuthorInfo(name);

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    ...(info ? {
      alternateName: info.name_kana,
      birthDate: String(info.birth_year),
      ...(info.death_year > 0 ? { deathDate: String(info.death_year) } : {}),
      description: info.description,
      ...(info.image ? { image: `https://hitofumi.jp${info.image}` } : {}),
    } : {}),
    url: `https://hitofumi.jp/author/${encodeURIComponent(name)}`,
    mainEntityOfPage: {
      "@type": "WebPage",
      url: `https://hitofumi.jp/author/${encodeURIComponent(name)}`,
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: "https://hitofumi.jp" },
      { "@type": "ListItem", position: 2, name: "作者一覧", item: "https://hitofumi.jp/authors" },
      { "@type": "ListItem", position: 3, name, item: `https://hitofumi.jp/author/${encodeURIComponent(name)}` },
    ],
  };

  return (
    <>
      <JsonLd data={personJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <AuthorDetailView name={name} info={info ?? null} works={entry.works} />
    </>
  );
}
