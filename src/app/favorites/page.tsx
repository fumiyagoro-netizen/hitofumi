import { getAllPunchlineBriefs } from "@/lib/data";
import FavoritesView from "./FavoritesView";

export default function FavoritesPage() {
  const allPunchlines = getAllPunchlineBriefs();
  return <FavoritesView allPunchlines={allPunchlines} />;
}
