import { getSourceSentences } from "@/lib/data";

/** 読みやすく直した一文の、もとの文。「さがす」で原文の言葉からも見つけられるように、検索の画面だけが読み込む */
export const dynamic = "force-static";

export function GET() {
  return Response.json(getSourceSentences());
}
