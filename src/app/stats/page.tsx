import type { Metadata } from "next";
import { getAllPunchlineBriefs, getAllWorkBriefs } from "@/lib/data";
import StatsView from "./StatsView";

/** 端末に残した自分の記録を見るページなので、検索には出さない */
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function StatsPage() {
  const allPunchlines = getAllPunchlineBriefs();
  const allWorks = getAllWorkBriefs();
  return <StatsView allPunchlines={allPunchlines} allWorks={allWorks} />;
}
