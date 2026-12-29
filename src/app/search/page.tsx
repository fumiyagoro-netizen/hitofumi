import type { Metadata } from "next";
import { getAllWorks, getAllWorkBriefs, getTopEmotions } from "@/lib/data";
import SearchView from "./SearchView";

export const metadata: Metadata = {
  title: "検索 — 作品・名言・作者を探す",
  description:
    "ひとふみに収録されている名作文学を、タイトル・作者名・名言のキーワードで検索。太宰治・夏目漱石・芥川龍之介などの作品から探せる。",
  alternates: {
    canonical: "/search",
  },
  openGraph: {
    title: "検索 — 作品・名言・作者を探す",
    description:
      "名作文学をキーワードで検索。タイトル・作者名・名言から探せる。",
    url: "/search",
  },
  twitter: {
    card: "summary_large_image",
    title: "検索 — 作品・名言・作者を探す",
    description:
      "名作文学をキーワードで検索。タイトル・作者名・名言から探せる。",
  },
};

export default function SearchPage() {
  const tags = Object.fromEntries(getAllWorks().map((w) => [w.work_id, w.tags?.join(" ") ?? ""]));
  return <SearchView allWorks={getAllWorkBriefs()} tags={tags} suggestions={getTopEmotions(12)} />;
}
