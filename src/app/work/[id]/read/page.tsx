import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getWork, getWorkFull, getAllWorkBriefs, getAllWorks } from "@/lib/data";
import ReadingView from "./ReadingView";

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

  // 作品ページは「あらすじ・名言」、こちらは「本文」のページだとわかる題にする
  const whole = work.partial ? "冒頭" : "全文";
  const title = `『${work.title}』${whole} — ${work.author}｜原文と読みやすい文で無料`;
  const description = `${work.author}『${work.title}』の${whole}を無料で読める。原文と、今の言葉に整えた「読みやすく」を切り替えられ、縦読み・横読み、字の大きさ、栞と付箋に対応。読む時間の目安は約${work.reading_time_min}分。`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `/work/${id}/read`,
      images: [`/work/${id}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/work/${id}/opengraph-image`],
    },
    alternates: {
      canonical: `/work/${id}/read`,
    },
  };
}

export default async function ReadPage({ params }: Props) {
  const { id } = await params;
  const work = getWorkFull(id);
  if (!work) notFound();

  // Get other works for "next" suggestions (lightweight, no sections)
  const allWorks = getAllWorkBriefs();
  const allOtherWorks = allWorks.filter((w) => w.work_id !== id);
  const sameAuthorWorks = allOtherWorks.filter((w) => w.author === work.author).slice(0, 4);
  const sameGenreWorks = allOtherWorks.filter((w) => w.genre === work.genre && w.author !== work.author).slice(0, 4);
  const otherWorks = allOtherWorks.slice(0, 4);

  return <ReadingView work={work} allWorks={allWorks} otherWorks={otherWorks} sameAuthorWorks={sameAuthorWorks} sameGenreWorks={sameGenreWorks} />;
}
