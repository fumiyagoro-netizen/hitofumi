import { notFound } from "next/navigation";
import { getPunchline, getSiblingPunchlines } from "@/lib/data";
import ExplanationView from "./ExplanationView";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ExplanationPage({ params }: Props) {
  const { id } = await params;
  const data = getPunchline(id);
  if (!data) notFound();

  const siblings = getSiblingPunchlines(id, data.work.work_id);

  return <ExplanationView punchline={data} work={data.work} siblings={siblings} />;
}
