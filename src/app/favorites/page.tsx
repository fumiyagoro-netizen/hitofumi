import type { Metadata } from "next";
import FavoritesView from "./FavoritesView";

/** 端末に残した自分の記録を見るページなので、検索には出さない */
export const metadata: Metadata = {
  title: "お気に入り",
  robots: { index: false, follow: true },
};

export default function FavoritesPage() {
  return <FavoritesView />;
}
