import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPunchline, getAllPunchlines } from "@/lib/data";
import PunchlineFeed from "./PunchlineFeed";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const data = getPunchline(id);

  if (!data) {
    return { title: "ひとふみ" };
  }

  const titleText =
    data.text.length > 60 ? data.text.slice(0, 60) + "..." : data.text;

  return {
    title: `${titleText} | ひとふみ`,
    description: `${data.work.author}『${data.work.title}』より`,
    openGraph: {
      title: titleText,
      description: `${data.work.author}『${data.work.title}』より`,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: titleText,
      description: `${data.work.author}『${data.work.title}』より`,
    },
  };
}

export default async function PunchlinePage({ params }: Props) {
  const { id } = await params;
  const data = getPunchline(id);
  if (!data) notFound();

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

  return (
    <PunchlineFeed
      initial={initial}
      all={all}
    />
  );
}
