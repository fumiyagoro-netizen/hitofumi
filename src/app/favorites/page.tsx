import type { Metadata } from "next";
import { getAllPunchlineBriefs } from "@/lib/data";
import FavoritesView from "./FavoritesView";

/** 端末に残した自分の記録を見るページなので、検索には出さない */
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function FavoritesPage() {
  const allPunchlines = getAllPunchlineBriefs();
  return <FavoritesView allPunchlines={allPunchlines} />;
}
