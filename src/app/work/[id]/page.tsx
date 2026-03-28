import { notFound } from "next/navigation";
import { getWork } from "@/lib/data";
import WorkSummaryView from "./WorkSummaryView";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function WorkPage({ params }: Props) {
  const { id } = await params;
  const work = getWork(id);
  if (!work) notFound();

  return <WorkSummaryView work={work} />;
}
