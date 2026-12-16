import { getAllPunchlineBriefs, getAllWorkBriefs } from "@/lib/data";
import HistoryView from "./HistoryView";

export default function HistoryPage() {
  const allPunchlines = getAllPunchlineBriefs();
  const allWorks = getAllWorkBriefs();
  return <HistoryView allPunchlines={allPunchlines} allWorks={allWorks} />;
}
