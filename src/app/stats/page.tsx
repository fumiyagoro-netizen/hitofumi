import { getAllPunchlines, getAllWorks } from "@/lib/data";
import StatsView from "./StatsView";

export default function StatsPage() {
  const allPunchlines = getAllPunchlines();
  const allWorks = getAllWorks();
  return <StatsView allPunchlines={allPunchlines} allWorks={allWorks} />;
}
