import { getAllPunchlines } from "@/lib/data";
import FavoritesView from "./FavoritesView";

export default function FavoritesPage() {
  const allPunchlines = getAllPunchlines();
  return <FavoritesView allPunchlines={allPunchlines} />;
}
