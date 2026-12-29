import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllAuthors, getAuthorInfo } from "@/lib/data";
import { getFamousQuotes } from "@/lib/famous-quotes";
import MeigenView from "./MeigenView";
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

  const punchlineCount = entry.works.reduce(
    (sum, w) => sum + w.punchlines.length,
    0
  );
  const title = `${name}の名言・名文集${punchlineCount}選 — 心に残る言葉`;
  const description = `${name}の作品から厳選した名言・名文・格言${punchlineCount}選。${entry.works
    .slice(0, 3)
    .map((w) => `『${w.title}』`)
    .join("")}${entry.works.length > 3 ? "など" : ""}の名言を紹介。`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/author/${encodeURIComponent(name)}/meigen`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `/author/${encodeURIComponent(name)}/meigen`,
    },
  };
}

export default async function AuthorMeigenPage({ params }: Props) {
  const { name: rawName } = await params;
  const name = decodeURIComponent(rawName);
  const authors = getAllAuthors();
  const entry = authors.find((a) => a.name === name);
  if (!entry) notFound();

  const info = getAuthorInfo(name);
  const famousQuotes = getFamousQuotes(name);

  // Collect all punchlines from this author
  const allPunchlines = entry.works.flatMap((w) =>
    w.punchlines.map((pl) => ({ ...pl, work: w }))
  );

  // FAQ structured data with famous quotes
  const faqItems = famousQuotes.map((fq) => ({
    "@type": "Question" as const,
    name: `${name}の名言「${fq.quote.length > 30 ? fq.quote.slice(0, 30) + "…" : fq.quote}」の出典は？`,
    acceptedAnswer: {
      "@type": "Answer" as const,
      text: `${name}の${fq.source}に収録されている言葉です。`,
    },
  }));

  // Add a general FAQ about the author's quotes
  faqItems.unshift({
    "@type": "Question" as const,
    name: `${name}の有名な名言は？`,
    acceptedAnswer: {
      "@type": "Answer" as const,
      text: famousQuotes.length > 0
        ? `${name}の有名な名言には${famousQuotes
            .slice(0, 3)
            .map((fq) => `「${fq.quote.length > 20 ? fq.quote.slice(0, 20) + "…" : fq.quote}」（${fq.source}）`)
            .join("、")}などがあります。ひとふみでは${name}の作品から厳選した名言・名文${allPunchlines.length}選を紹介しています。`
        : `ひとふみでは${name}の作品から厳選した名言・名文${allPunchlines.length}選を紹介しています。`,
    },
  });

  const faqJsonLd = faqItems.length > 1
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqItems,
      }
    : null;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "ホーム",
        item: "https://hitofumi.jp",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "作者一覧",
        item: "https://hitofumi.jp/authors",
      },
      {
        "@type": "ListItem",
        position: 3,
        name,
        item: `https://hitofumi.jp/author/${encodeURIComponent(name)}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: "名言集",
        item: `https://hitofumi.jp/author/${encodeURIComponent(name)}/meigen`,
      },
    ],
  };

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${name}の名言・名文集`,
    description: `${name}の作品から厳選した名言・名文${allPunchlines.length}選`,
    url: `https://hitofumi.jp/author/${encodeURIComponent(name)}/meigen`,
    numberOfItems: allPunchlines.length,
    isPartOf: {
      "@type": "WebSite",
      name: "ひとふみ",
      url: "https://hitofumi.jp",
    },
  };

  return (
    <>
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      {faqJsonLd && <JsonLd data={faqJsonLd} />}
      <MeigenView
        name={name}
        info={info ?? null}
        works={entry.works}
        punchlines={allPunchlines}
        famousQuotes={famousQuotes}
      />
    </>
  );
}
