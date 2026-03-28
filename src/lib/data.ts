import type { Work, Punchline, Shelf } from "@/types/content";
import merosData from "@/data/works/meros.json";
import joseitoData from "@/data/works/joseito.json";
import fugakuData from "@/data/works/fugaku.json";
import ningenData from "@/data/works/ningen.json";
import shayoData from "@/data/works/shayo.json";
import gingaData from "@/data/works/ginga.json";
import rashomonData from "@/data/works/rashomon.json";
import sangetsukiData from "@/data/works/sangetsuki.json";
import lemonData from "@/data/works/lemon.json";
import yodakaData from "@/data/works/yodaka.json";
import shelvesData from "@/data/shelves.json";

const works: Work[] = [
  merosData as Work,
  joseitoData as Work,
  fugakuData as Work,
  ningenData as Work,
  shayoData as Work,
  gingaData as Work,
  rashomonData as Work,
  sangetsukiData as Work,
  lemonData as Work,
  yodakaData as Work,
];

export function getAllWorks(): Work[] {
  return works;
}

export function getWork(workId: string): Work | undefined {
  return works.find((w) => w.work_id === workId);
}

export function getPunchline(punchlineId: string): (Punchline & { work: Work }) | undefined {
  for (const work of works) {
    const pl = work.punchlines.find((p) => p.id === punchlineId);
    if (pl) return { ...pl, work };
  }
  return undefined;
}

export function getShelves(): (Shelf & { punchlines: (Punchline & { work: Work })[] })[] {
  return (shelvesData as Shelf[]).map((shelf) => ({
    ...shelf,
    punchlines: shelf.punchline_ids
      .map((id) => getPunchline(id))
      .filter((p): p is Punchline & { work: Work } => p !== undefined),
  }));
}
