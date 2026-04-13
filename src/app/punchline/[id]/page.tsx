import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getPunchline, getAllPunchlines, getWork } from "@/lib/data";
import PunchlineFeed from "./PunchlineFeed";
import JsonLd from "@/components/JsonLd";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ author?: string }>;
}

export function generateStaticParams() {
  return getAllPunchlines().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const data = getPunchline(id);

  if (!data) {
    return { title: "ひとふみが見つかりません" };
  }

  const quote =
    data.text.length > 50 ? data.text.slice(0, 50) + "…" : data.text;
  const title = `「${quote}」— ${data.work.author}『${data.work.title}』の名言`;
  const description = `${data.work.author}『${data.work.title}』より。${data.explanation ? data.explanation.slice(0, 100) : data.context_hint}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `/punchline/${id}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `/punchline/${id}`,
    },
  };
}

export default async function PunchlinePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { author: authorFilter } = await searchParams;
  const data = getPunchline(id);
  if (!data) {
    // 削除済みパンチライン → 同じ作品の有効なパンチラインへ301リダイレクト
    const workId = id.replace(/-\d+$/, "");
    const work = getWork(workId);
    if (work) {
      const all = getAllPunchlines();
      const firstValid = all.find((p) => p.work.work_id === workId);
      redirect(firstValid ? `/punchline/${firstValid.id}` : `/work/${workId}`);
    }
    notFound();
  }

  const all = getAllPunchlines().map((p) => ({
    punchline: {
      id: p.id,
      text: p.text,
      emotion: p.emotion,
      situation: p.situation,
      impact_type: p.impact_type,
      position: p.position,
      context_hint: p.context_hint,
      explanation: p.explanation,
      hook: p.hook,
      gradient: p.gradient,
      tags: p.tags,
    },
    work: p.work,
  }));

  const initial = all.find((p) => p.punchline.id === id)!;

  let filtered;
  if (authorFilter) {
    // 著者名言ページからの遷移: その著者のパンチラインのみ
    const decodedAuthor = decodeURIComponent(authorFilter);
    filtered = all.filter((p) => p.work.author === decodedAuthor);
  } else {
    const isOpening = initial.punchline.position === "冒頭";
    // 書きだし→書きだしのみ、通常→書きだし除外
    filtered = isOpening
      ? all.filter((p) => p.punchline.position === "冒頭")
      : all.filter((p) => p.punchline.position !== "冒頭");
  }

  const quotationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Quotation",
    text: data.text,
    creator: {
      "@type": "Person",
      name: data.work.author,
    },
    isPartOf: {
      "@type": "Book",
      name: data.work.title,
      author: { "@type": "Person", name: data.work.author },
    },
    url: `https://hitofumi.jp/punchline/${id}`,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "ホーム", item: "https://hitofumi.jp" },
      { "@type": "ListItem", position: 2, name: data.work.title, item: `https://hitofumi.jp/work/${data.work.work_id}` },
      { "@type": "ListItem", position: 3, name: data.text.slice(0, 30), item: `https://hitofumi.jp/punchline/${id}` },
    ],
  };

  return (
    <>
      <JsonLd data={quotationJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <PunchlineFeed initial={initial} all={filtered} />
    </>
  );
}
