import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getPunchline, getAllPunchlines, getHaikeiOf, getSiblingPunchlines, getWork, toFeedItem } from "@/lib/data";
import { hasHaikei } from "@/lib/feed";
import { isTranslated, sourceName, sourceShortName } from "@/lib/genbun";
import type { Haikei, WorkMeta } from "@/types/content";
import PunchlineFeed from "./PunchlineFeed";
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
    return { title: "ひとふみが見つかりません" };
  }

  const quote = quoted(data.text, 50);
  const haikei = getHaikeiOf(data.work.work_id)[id];
  // 一文の意味（と原文）をこのページで読めるので、題にも入れる
  const meaning = haikei.original && !isTranslated(data.work.work_id) ? "意味と原文" : "意味";
  const title = hasHaikei(id)
    ? `${quote}の${meaning} — ${data.work.author}『${data.work.title}』の名言`
    : `${quote}— ${data.work.author}『${data.work.title}』の書き出し｜意味と${sourceShortName(data.work.work_id)}`;
  const description = hasHaikei(id)
    ? `${data.work.author}『${data.work.title}』より。${sourceSentence(data.text, data.work, haikei)}${data.explanation.slice(0, 100)}`
    : `${data.work.author}『${data.work.title}』の書き出し。${sourceSentence(data.text, data.work, haikei)}${haikei.explanation || haikei.about}`;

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

/** 「」に入れる。長ければ n 字で切る。もとから全体が「」に入っている会話の文はかっこを重ねず、中の「」は『』にする */
function quoted(text: string, n: number): string {
  const speech = /^「[^「」]*」$/.test(text);
  const inner = speech ? text.slice(1, -1) : text.replace(/「/g, "『").replace(/」/g, "』");
  return `「${inner.length > n ? `${inner.slice(0, n)}…` : inner}」`;
}

/** 説明文に入れる「原文は「…」。」。読みやすくと同じ文なら、何も入れない */
function sourceSentence(text: string, work: WorkMeta, { original }: Haikei): string {
  return original && original !== text ? `${sourceName(work.work_id)}は${quoted(original.replace(/\n/g, ""), 40)}。` : "";
}

/**
 * 一文のページ。どの一文のページも同じ形で先に作っておく。
 * 「?author=」（作家の名言集から来たとき）はブラウザ側で読む。ここで searchParams を読むと、開くたびに作り直しになる。
 */
export default async function PunchlinePage({ params }: Props) {
  const { id } = await params;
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

  // 続きの一文は、画面が /data/feed.json から読み込む
  const haikei = getHaikeiOf(data.work.work_id)[id];
  const siblings = getSiblingPunchlines(id, data.work.work_id).map((p) => toFeedItem(p).punchline);

  const quotationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Quotation",
    // 作者の言葉として書き出すので、読みやすく直した文ではなく、原文を入れる
    text: haikei.original?.replace(/……$/, "") ?? data.text,
    ...(haikei.explanation ? { description: haikei.explanation } : {}),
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
      <PunchlineFeed initial={toFeedItem(data)} haikei={haikei} siblings={siblings} />
    </>
  );
}
