import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllWorks, getWork, getAuthorInfo } from "@/lib/data";
import WorkSummaryView from "./WorkSummaryView";
import JsonLd from "@/components/JsonLd";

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

  const title = `『${work.title}』${work.author} — あらすじ・名言・全文`;
  const description = `${work.one_line} ${work.author}の${work.genre}『${work.title}』のあらすじ、名言（ひとふみ）${work.punchlines.length}選、全文が読める。`;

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

  return (
    <>
      <JsonLd data={bookJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <WorkSummaryView work={work} />
    </>
  );
}
