import type { Metadata } from "next";
import HistoryView from "./HistoryView";

/** 端末に残した自分の記録を見るページなので、検索には出さない */
export const metadata: Metadata = {
  title: "履歴",
  robots: { index: false, follow: true },
};

export default function HistoryPage() {
  return <HistoryView />;
}
