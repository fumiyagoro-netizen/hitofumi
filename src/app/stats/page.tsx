import { getAllPunchlineBriefs, getAllWorkBriefs } from "@/lib/data";
import StatsView from "./StatsView";

export default function StatsPage() {
  const allPunchlines = getAllPunchlineBriefs();
  const allWorks = getAllWorkBriefs();
  return <StatsView allPunchlines={allPunchlines} allWorks={allWorks} />;
}
