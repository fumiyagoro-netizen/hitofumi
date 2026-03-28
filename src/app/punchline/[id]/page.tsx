import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPunchline, getAdjacentPunchlines } from "@/lib/data";
import PunchlineView from "./PunchlineView";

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

  const { prev, next } = getAdjacentPunchlines(id);

  return (
    <PunchlineView
      punchline={data}
      work={data.work}
      prevId={prev?.id ?? null}
      nextId={next?.id ?? null}
    />
  );
}
