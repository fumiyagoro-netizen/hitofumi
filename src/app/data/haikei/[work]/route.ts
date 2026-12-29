import { getAllWorks, getHaikeiOf } from "@/lib/data";

/** その作品の、一文の背景。一文のページで「一文の背景」を開いたときに読み込む */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllWorks().map((w) => ({ work: w.work_id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ work: string }> }) {
  const { work } = await params;
  return Response.json(getHaikeiOf(work));
}
