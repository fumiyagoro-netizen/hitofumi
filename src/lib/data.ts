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
// 2022年ランキング追加分
import kumonoitoData from "@/data/works/kumonoito.json";
import hanaData from "@/data/works/hana.json";
import darakuData from "@/data/works/daraku.json";
import amenimoData from "@/data/works/amenimo.json";
import chumonData from "@/data/works/chumon.json";
import dzakaData from "@/data/works/dzaka.json";
import viyonnotData from "@/data/works/viyonnot.json";
import maihimeData from "@/data/works/maihime.json";
import ningenisuData from "@/data/works/ningenisu.json";
import kaijinData from "@/data/works/kaijin.json";
import yumejuyaData from "@/data/works/yumejuya.json";
import henshinData from "@/data/works/henshin.json";
import gakumonData from "@/data/works/gakumon.json";
import kanikosenData from "@/data/works/kanikosen.json";
import omoidenokiData from "@/data/works/omoidenoki.json";
import botchanData from "@/data/works/botchan.json";
import kusamakuraData from "@/data/works/kusamakura.json";
import dograData from "@/data/works/dogra.json";
import sanshiroData from "@/data/works/sanshiro.json";
import kokoroData from "@/data/works/kokoro.json";
import chijinData from "@/data/works/chijin.json";
import tsumitobatsuData from "@/data/works/tsumitobatsu.json";
import wagahaiData from "@/data/works/wagahai.json";
import tonoData from "@/data/works/tono.json";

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
  // 2022年ランキング追加分
  kumonoitoData as Work,
  hanaData as Work,
  darakuData as Work,
  amenimoData as Work,
  chumonData as Work,
  dzakaData as Work,
  viyonnotData as Work,
  maihimeData as Work,
  ningenisuData as Work,
  kaijinData as Work,
  yumejuyaData as Work,
  henshinData as Work,
  gakumonData as Work,
  kanikosenData as Work,
  omoidenokiData as Work,
  botchanData as Work,
  kusamakuraData as Work,
  dograData as Work,
  sanshiroData as Work,
  kokoroData as Work,
  chijinData as Work,
  tsumitobatsuData as Work,
  wagahaiData as Work,
  tonoData as Work,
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

/** 全パンチラインを取得 */
export function getAllPunchlines(): (Punchline & { work: Work })[] {
  return works.flatMap((work) =>
    work.punchlines.map((pl) => ({ ...pl, work }))
  );
}

/** 指定パンチラインの前後を取得（フィード順） */
export function getAdjacentPunchlines(currentId: string): {
  prev: (Punchline & { work: Work }) | null;
  next: (Punchline & { work: Work }) | null;
} {
  const all = getAllPunchlines();
  const idx = all.findIndex((p) => p.id === currentId);
  return {
    prev: idx > 0 ? all[idx - 1] : null,
    next: idx < all.length - 1 ? all[idx + 1] : null,
  };
}

/** 同じ作品の他のパンチラインを取得 */
export function getSiblingPunchlines(
  currentId: string,
  workId: string
): (Punchline & { work: Work })[] {
  const work = getWork(workId);
  if (!work) return [];
  return work.punchlines
    .filter((p) => p.id !== currentId)
    .map((p) => ({ ...p, work }));
}

/** ランダムにパンチラインを取得（現在のIDを除外） */
export function getRandomPunchlines(
  excludeId: string,
  count: number
): (Punchline & { work: Work })[] {
  const all = getAllPunchlines().filter((p) => p.id !== excludeId);
  const shuffled = [...all].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

/**
 * パンチラインの属性から自動生成される棚定義。
 * 作品が増えると自動的にパンチラインが棚に追加される。
 */
export interface AutoShelf {
  title: string;
  punchlines: (Punchline & { work: Work })[];
}

/** 作者ごとに作品をグループ化 */
export function getWorksByAuthor(): { author: string; works: Work[] }[] {
  const map = new Map<string, Work[]>();
  for (const w of works) {
    const list = map.get(w.author) || [];
    list.push(w);
    map.set(w.author, list);
  }
  return Array.from(map.entries())
    .map(([author, ws]) => ({ author, works: ws }))
    .sort((a, b) => b.works.length - a.works.length);
}

export function getAutoShelves(): AutoShelf[] {
  const all = getAllPunchlines();

  return [
    {
      title: "今日のひとふみ",
      // 全パンチラインから日替わりで選出（呼び出し側でシャッフル＆スライス）
      punchlines: all,
    },
    {
      title: "せつない気分のときに",
      punchlines: all.filter((p) => p.impact_type === "共感"),
    },
    {
      title: "はっとする瞬間",
      punchlines: all.filter((p) => p.impact_type === "驚き"),
    },
    {
      title: "自分を見つめ直したいときに",
      punchlines: all.filter((p) => p.impact_type === "問い"),
    },
    {
      title: "物語のクライマックス",
      punchlines: all.filter(
        (p) => p.position === "終盤" || p.position === "ラスト"
      ),
    },
  ];
}
