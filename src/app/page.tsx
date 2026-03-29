import { getAutoShelves, getAllWorks, getWorksByAuthor } from "@/lib/data";
import HomeView from "@/components/HomeView";

export default function Home() {
  const shelves = getAutoShelves();
  const works = getAllWorks();
  const authors = getWorksByAuthor();

  return <HomeView shelves={shelves} works={works} authors={authors} />;
}
