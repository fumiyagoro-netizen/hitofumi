import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getPunchline, getAllPunchlines, getSiblingPunchlines, getWork } from "@/lib/data";
import ExplanationView from "./ExplanationView";
import JsonLd from "@/components/JsonLd";

interface Props {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return getAllPunchlines().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const data = getPunchline(id);

  if (!data) {
    return { title: "背景解説が見つかりません" };
  }

  const quote =
    data.text.length > 40 ? data.text.slice(0, 40) + "…" : data.text;
  const title = `「${quote}」の意味と背景解説 — ${data.work.author}『${data.work.title}』`;
  const description = data.explanation
    ? data.explanation.slice(0, 160)
    : `${data.work.author}『${data.work.title}』の名言「${quote}」の背景を解説。`;

  return {
    title,
    description,
    // このページは検索には出さない（アプリの中ではそのまま使う）。同じ文章を一文のページ（/punchline/[id]）に
    // 載せていて、検索にはそちらを出す。一文ごとに薄いページが2枚ずつ並ばないようにするため。
    robots: { index: false, follow: true },
    openGraph: {
      title,
      description,
      type: "article",
      url: `/punchline/${id}/explanation`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `/punchline/${id}/explanation`,
    },
  };
}

export default async function ExplanationPage({ params }: Props) {
  const { id } = await params;
  const data = getPunchline(id);
  if (!data) {
    // 削除済みパンチライン → 同じ作品の有効なパンチラインへ301リダイレクト
    const workId = id.replace(/-\d+$/, "");
    const work = getWork(workId);
    if (work) {
      const all = getAllPunchlines();
      const firstValid = all.find((p) => p.work.work_id === workId);
      redirect(firstValid ? `/punchline/${firstValid.id}/explanation` : `/work/${workId}`);
    }
    notFound();
  }

  const siblings = getSiblingPunchlines(id, data.work.work_id);

  const allPunchlines = getAllPunchlines();
  const relatedByEmotion = allPunchlines
    .filter(p => p.emotion === data.emotion && p.id !== id && p.work.work_id !== data.work.work_id)
    .slice(0, 6);

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `「${data.text.slice(0, 60)}」の意味と背景解説`,
    description: data.explanation?.slice(0, 160),
    author: {
      "@type": "Organization",
      name: "ひとふみ",
      url: "https://hitofumi.jp",
    },
    about: {
      "@type": "Quotation",
      text: data.text,
      creator: { "@type": "Person", name: data.work.author },
      isPartOf: { "@type": "Book", name: data.work.title },
    },
    url: `https://hitofumi.jp/punchline/${id}/explanation`,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: "https://hitofumi.jp" },
      { "@type": "ListItem", position: 2, name: data.work.title, item: `https://hitofumi.jp/work/${data.work.work_id}` },
      { "@type": "ListItem", position: 3, name: data.text.slice(0, 20), item: `https://hitofumi.jp/punchline/${id}` },
      { "@type": "ListItem", position: 4, name: "背景解説", item: `https://hitofumi.jp/punchline/${id}/explanation` },
    ],
  };

  return (
    <>
      <JsonLd data={articleJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <ExplanationView punchline={data} work={data.work} siblings={siblings} relatedByEmotion={relatedByEmotion} />
    </>
  );
}
