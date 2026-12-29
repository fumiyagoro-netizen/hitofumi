import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllAuthors, getAuthorInfo } from "@/lib/data";
import { getFamousQuotes } from "@/lib/famous-quotes";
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
  const title = `${name}の名言・格言と作品一覧 — ${workTitles}の名言が読める`;
  const text = entry.works.some((w) => w.partial) ? "本文" : "全文";
  const description = info
    ? `${info.description.slice(0, 80)} ${name}の代表作${workTitles}${entry.works.length > 3 ? "など" : ""}の名言・格言・名文と${text}が無料で読める。`
    : `${name}の代表作${workTitles}${entry.works.length > 3 ? "など" : ""}の名言・格言・名文と${text}が無料で読める。`;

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

  // FAQ structured data with famous quotes
  const famousQuotes = getFamousQuotes(name);
  const allPunchlineCount = entry.works.reduce(
    (sum, w) => sum + w.punchlines.length,
    0
  );
  const faqItems = [];

  // General FAQ
  faqItems.push({
    "@type": "Question",
    name: `${name}の有名な名言は？`,
    acceptedAnswer: {
      "@type": "Answer",
      text: famousQuotes.length > 0
        ? `${name}の有名な名言には${famousQuotes
            .slice(0, 3)
            .map((fq) => `「${fq.quote.length > 25 ? fq.quote.slice(0, 25) + "…" : fq.quote}」（${fq.source}）`)
            .join("、")}などがあります。ひとふみでは${name}の作品から厳選した名言・名文${allPunchlineCount}選を紹介しています。`
        : `ひとふみでは${name}の作品から厳選した名言・名文${allPunchlineCount}選を紹介しています。`,
    },
  });

  // Per-quote FAQs
  for (const fq of famousQuotes.slice(0, 3)) {
    faqItems.push({
      "@type": "Question",
      name: `${name}の名言「${fq.quote.length > 30 ? fq.quote.slice(0, 30) + "…" : fq.quote}」の出典は？`,
      acceptedAnswer: {
        "@type": "Answer",
        text: `この名言は${name}の${fq.source}に収録されている言葉です。`,
      },
    });
  }

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems,
  };

  return (
    <>
      <JsonLd data={personJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <AuthorDetailView name={name} info={info ?? null} works={entry.works} />
    </>
  );
}
