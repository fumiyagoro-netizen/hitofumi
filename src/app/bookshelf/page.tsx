import type { Metadata } from "next";
import { getAllWorkBriefs } from "@/lib/data";
import BookshelfView from "./BookshelfView";

/** 端末に残した自分の記録を見るページなので、検索には出さない */
export const metadata: Metadata = {
  title: "本棚",
  robots: { index: false, follow: true },
};

export default function BookshelfPage() {
  const allWorks = getAllWorkBriefs();
  return <BookshelfView allWorks={allWorks} />;
}
