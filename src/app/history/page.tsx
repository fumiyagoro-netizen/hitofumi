import { getAllPunchlines, getAllWorks } from "@/lib/data";
import HistoryView from "./HistoryView";

export default function HistoryPage() {
  const allPunchlines = getAllPunchlines();
  const allWorks = getAllWorks();
  return <HistoryView allPunchlines={allPunchlines} allWorks={allWorks} />;
}
