import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getPunchline, getAllPunchlines, getHaikeiOf, getSiblingPunchlines, getWork, toFeedItem } from "@/lib/data";
import { hasHaikei } from "@/lib/feed";
import { sourceName, sourceShortName } from "@/lib/genbun";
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
  // 一文の意味をこのページで読めるので、題にも入れる
  const title = hasHaikei(id)
    ? `${quote}の意味 — ${data.work.author}『${data.work.title}』の名言`
    : `${quote}— ${data.work.author}『${data.work.title}』の書き出し｜意味と${sourceShortName(data.work.work_id)}`;
  const description = hasHaikei(id)
    ? `${data.work.author}『${data.work.title}』より。${data.explanation.slice(0, 100)}`
    : openingDescription(data.text, data.work, getHaikeiOf(data.work.work_id)[id]);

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

/** 書きだしのページの説明文。原文が読みやすくと違うときは、原文も入れる */
function openingDescription(text: string, work: WorkMeta, { original, explanation, about }: Haikei): string {
  const source = original && original !== text ? `${sourceName(work.work_id)}は${quoted(original, 40)}。` : "";
  return `${work.author}『${work.title}』の書き出し。${source}${explanation || about}`;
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
    text: data.text,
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
