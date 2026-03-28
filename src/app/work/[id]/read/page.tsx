import { notFound } from "next/navigation";
import { getWork, getAllWorks } from "@/lib/data";
import ReadingView from "./ReadingView";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ReadPage({ params }: Props) {
  const { id } = await params;
  const work = getWork(id);
  if (!work) notFound();

  // Get other works for "next" suggestions
  const otherWorks = getAllWorks().filter((w) => w.work_id !== id).slice(0, 4);

  return <ReadingView work={work} otherWorks={otherWorks} />;
}
