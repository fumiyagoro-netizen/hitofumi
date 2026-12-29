import { getFeedData } from "@/lib/data";

/**
 * 一文のページで次々に見せる、全部の一文。
 * 一文のページは約1,500枚あるので、ページごとに入れずに、この1つを読み込んで使い回す。
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json(getFeedData());
}
