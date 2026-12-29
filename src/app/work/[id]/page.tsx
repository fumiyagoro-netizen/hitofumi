import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllWorks, getWork, getAuthorInfo, getOpeningOf, getWorkGuide } from "@/lib/data";
import WorkSummaryView from "./WorkSummaryView";
import JsonLd from "@/components/JsonLd";
import { sourceName } from "@/lib/genbun";
import { yearAnswer } from "@/lib/year";

interface Props {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return getAllWorks().map((w) => ({ id: w.work_id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const work = getWork(id);
  if (!work) return { title: "作品が見つかりません" };

  const title = `『${work.title}』のあらすじと名言 — ${work.author}｜${work.partial ? "冒頭を無料で読む" : "全文無料"}`;
  const description = `${work.one_line} ${work.author}『${work.title}』のあらすじ・名言・格言${work.punchlines.length}選と${work.partial ? "冒頭" : "全文"}が無料で読める。${work.summary.slice(0, 80)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `/work/${id}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `/work/${id}`,
    },
  };
}

export default async function WorkPage({ params }: Props) {
  const { id } = await params;
  const work = getWork(id);
  if (!work) notFound();

  const authorInfo = getAuthorInfo(work.author);
  // 本文を読んで書き足した読みどころ（ある作品だけ）
  const guide = getWorkGuide(id);
  const opening = getOpeningOf(id);

  const bookJsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: work.title,
    author: {
      "@type": "Person",
      name: work.author,
      ...(authorInfo ? {
        birthDate: String(authorInfo.birth_year),
        deathDate: authorInfo.death_year > 0 ? String(authorInfo.death_year) : undefined,
        description: authorInfo.description,
      } : {}),
    },
    ...(work.year > 0 ? { datePublished: String(work.year) } : {}),
    description: work.summary,
    url: `https://hitofumi.jp/work/${id}`,
    inLanguage: "ja",
    genre: work.genre,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: "https://hitofumi.jp" },
      { "@type": "ListItem", position: 2, name: "作品一覧", item: "https://hitofumi.jp/works" },
      { "@type": "ListItem", position: 3, name: work.title, item: `https://hitofumi.jp/work/${id}` },
    ],
  };

  // FAQ structured data for あらすじ・名言
  const topQuotes = work.punchlines.slice(0, 3).map((pl) =>
    `「${pl.text.length > 25 ? pl.text.slice(0, 25) + "…" : pl.text}」`
  );

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `『${work.title}』のあらすじは？`,
        acceptedAnswer: {
          "@type": "Answer",
          text: work.summary,
        },
      },
      {
        "@type": "Question",
        name: `『${work.title}』の名言は？`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${work.author}『${work.title}』の名言には${topQuotes.join("、")}などがあります。ひとふみでは厳選した名言・名文${work.punchlines.length}選を紹介しています。`,
        },
      },
      ...(opening
        ? [
            {
              "@type": "Question",
              name: `『${work.title}』の書き出しは？`,
              acceptedAnswer: {
                "@type": "Answer",
                text: `「${opening.text}」です。${opening.original ? `${sourceName(id)}は「${opening.original}」。` : ""}`,
              },
            },
          ]
        : []),
      ...(work.year > 0
        ? [
            {
              "@type": "Question",
              name: `『${work.title}』はいつ書かれた作品？`,
              acceptedAnswer: {
                "@type": "Answer",
                text: yearAnswer(work),
              },
            },
          ]
        : []),
      ...(guide?.ending?.length
        ? [
            {
              "@type": "Question",
              name: `『${work.title}』の結末は？`,
              acceptedAnswer: {
                "@type": "Answer",
                text: guide.ending.join(""),
              },
            },
          ]
        : []),
    ],
  };

  return (
    <>
      <JsonLd data={bookJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <WorkSummaryView work={work} opening={opening} guide={guide} />
    </>
  );
}
