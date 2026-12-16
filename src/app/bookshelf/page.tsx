import { getAllWorkBriefs } from "@/lib/data";
import BookshelfView from "./BookshelfView";

export default function BookshelfPage() {
  const allWorks = getAllWorkBriefs();
  return <BookshelfView allWorks={allWorks} />;
}
