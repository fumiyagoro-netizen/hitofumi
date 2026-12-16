import { notFound } from "next/navigation";
import { getWorkFull, getAllWorkBriefs } from "@/lib/data";
import ReadingView from "./ReadingView";

interface Props {
  params: Promise<{ id: string }>;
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
