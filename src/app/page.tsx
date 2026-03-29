import { getAutoShelves, getAllWorks, getWorksByAuthor, getOpeningSentences } from "@/lib/data";
import HomeView from "@/components/HomeView";

export default function Home() {
  const shelves = getAutoShelves();
  const works = getAllWorks();
  const authors = getWorksByAuthor();
  const openings = getOpeningSentences();

  return <HomeView shelves={shelves} works={works} authors={authors} openings={openings} />;
}
