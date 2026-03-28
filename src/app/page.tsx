import { getAutoShelves, getAllWorks } from "@/lib/data";
import HomeView from "@/components/HomeView";

export default function Home() {
  const shelves = getAutoShelves();
  const works = getAllWorks();

  return <HomeView shelves={shelves} works={works} />;
}
