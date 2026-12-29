import type { Metadata } from "next";
import StatsView from "./StatsView";

/** 端末に残した自分の記録を見るページなので、検索には出さない */
export const metadata: Metadata = {
  title: "読書の記録",
  robots: { index: false, follow: true },
};

export default function StatsPage() {
  return <StatsView />;
}
