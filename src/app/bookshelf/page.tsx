import { getAllWorks } from "@/lib/data";
import BookshelfView from "./BookshelfView";

export default function BookshelfPage() {
  const allWorks = getAllWorks();
  return <BookshelfView allWorks={allWorks} />;
}
