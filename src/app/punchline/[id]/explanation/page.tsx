import { notFound } from "next/navigation";
import { getPunchline } from "@/lib/data";
import ExplanationView from "./ExplanationView";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ExplanationPage({ params }: Props) {
  const { id } = await params;
  const data = getPunchline(id);
  if (!data) notFound();

  return <ExplanationView punchline={data} work={data.work} />;
}
