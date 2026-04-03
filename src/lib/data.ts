import type { Work, WorkMeta, Punchline, Shelf, AuthorInfo } from "@/types/content";
import authorsData from "@/data/authors.json";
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
import kazetachinuData from "@/data/works/kazetachinu.json";
import koyahijiriData from "@/data/works/koyahijiri.json";
import chiisakiData from "@/data/works/chiisaki.json";
import toshishunData from "@/data/works/toshishun.json";
import takasebuneData from "@/data/works/takasebune.json";
import tebukuroData from "@/data/works/tebukuro.json";
import gongitsuneData from "@/data/works/gongitsune.json";
import umareiduruData from "@/data/works/umareiduru.json";
import meotozenzaiData from "@/data/works/meotozenzai.json";
import hakaiData from "@/data/works/hakai.json";
import sakuranomoriData from "@/data/works/sakuranomori.json";
import musashinoData from "@/data/works/musashino.json";
// 教養・哲学・思想作品
import nominData from "@/data/works/nomin.json";
import kouseiData from "@/data/works/kousei.json";
import kagakuData from "@/data/works/kagaku.json";
import kojinData from "@/data/works/kojin.json";
import jinseiData from "@/data/works/jinsei.json";
import chaData from "@/data/works/cha.json";
import ikiData from "@/data/works/iki.json";
import tetsugakuData from "@/data/works/tetsugaku.json";
import doryokuData from "@/data/works/doryoku.json";
import jikeiData from "@/data/works/jikei.json";
import aiData from "@/data/works/ai.json";
import bigakuData from "@/data/works/bigaku.json";
import soutaiData from "@/data/works/soutai.json";
import shousatData from "@/data/works/shousat.json";
import leonardoData from "@/data/works/leonardo.json";
import waldenData from "@/data/works/walden.json";
import gendairongoData from "@/data/works/gendairongo.json";
import pascalData from "@/data/works/pascal.json";
import faustData from "@/data/works/faust.json";
import rongomonoData from "@/data/works/rongomono.json";
import chumonnoData from "@/data/works/chumonno.json";
import gaucheData from "@/data/works/gauche.json";
import mikanData from "@/data/works/mikan.json";
import torokkoData from "@/data/works/torokko.json";
// 超短編作品
import haeData from "@/data/works/hae.json";
import saigonoData from "@/data/works/saigono.json";
import dendenData from "@/data/works/denden.json";
import majutsuData from "@/data/works/majutsu.json";
import momotaroData from "@/data/works/momotaro.json";
import gyofukukiData from "@/data/works/gyofukuki.json";
import ushitsubakiData from "@/data/works/ushitsubaki.json";
import meijindenData from "@/data/works/meijinden.json";
import yamanashiData from "@/data/works/yamanashi.json";
import hazakuraData from "@/data/works/hazakura.json";
// 新規追加作品
import yaginoutaData from "@/data/works/yaginouta.json";
import fukuoData from "@/data/works/fukuo.json";
// 超短編作品（追加バッチ）
import budouData from "@/data/works/budou.json";
import asaData from "@/data/works/asa.json";
import cementData from "@/data/works/cement.json";
import matsuData from "@/data/works/matsu.json";
import senninData from "@/data/works/sennin.json";
import kitsuneData from "@/data/works/kitsune.json";
import amedamaData from "@/data/works/amedama.json";
import sarukaniData from "@/data/works/sarukani.json";
// 新規追加作品（5作品）
import aruahouData from "@/data/works/aruahou.json";
import shiseiData from "@/data/works/shisei.json";
import gekashitsuData from "@/data/works/gekashitsu.json";
import kshotenData from "@/data/works/kshoten.json";
import akairousokuData from "@/data/works/akairousoku.json";
// 短編作品（追加バッチ2）
import chikukendanData from "@/data/works/chikukendan.json";
import ougonfukeiData from "@/data/works/ougonfukei.json";
import toujurouData from "@/data/works/toujurou.json";
import akaifuneData from "@/data/works/akaifune.json";
import katachiData from "@/data/works/katachi.json";
// 源氏物語（与謝野晶子訳）01〜33
import genji01Data from "@/data/works/genji_01.json";
import genji02Data from "@/data/works/genji_02.json";
import genji03Data from "@/data/works/genji_03.json";
import genji04Data from "@/data/works/genji_04.json";
import genji05Data from "@/data/works/genji_05.json";
import genji06Data from "@/data/works/genji_06.json";
import genji07Data from "@/data/works/genji_07.json";
import genji08Data from "@/data/works/genji_08.json";
import genji09Data from "@/data/works/genji_09.json";
import genji10Data from "@/data/works/genji_10.json";
import genji11Data from "@/data/works/genji_11.json";
import genji12Data from "@/data/works/genji_12.json";
import genji13Data from "@/data/works/genji_13.json";
import genji14Data from "@/data/works/genji_14.json";
import genji15Data from "@/data/works/genji_15.json";
import genji16Data from "@/data/works/genji_16.json";
import genji17Data from "@/data/works/genji_17.json";
import genji18Data from "@/data/works/genji_18.json";
import genji19Data from "@/data/works/genji_19.json";
import genji20Data from "@/data/works/genji_20.json";
import genji21Data from "@/data/works/genji_21.json";
import genji22Data from "@/data/works/genji_22.json";
import genji23Data from "@/data/works/genji_23.json";
import genji24Data from "@/data/works/genji_24.json";
import genji25Data from "@/data/works/genji_25.json";
import genji26Data from "@/data/works/genji_26.json";
import genji27Data from "@/data/works/genji_27.json";
import genji28Data from "@/data/works/genji_28.json";
import genji29Data from "@/data/works/genji_29.json";
import genji30Data from "@/data/works/genji_30.json";
import genji31Data from "@/data/works/genji_31.json";
import genji32Data from "@/data/works/genji_32.json";
import genji33Data from "@/data/works/genji_33.json";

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
  kazetachinuData as Work,
  koyahijiriData as Work,
  chiisakiData as Work,
  toshishunData as Work,
  takasebuneData as Work,
  tebukuroData as Work,
  gongitsuneData as Work,
  umareiduruData as Work,
  meotozenzaiData as Work,
  hakaiData as Work,
  sakuranomoriData as Work,
  musashinoData as Work,
  // 教養・哲学・思想作品
  nominData as Work,
  kouseiData as Work,
  kagakuData as Work,
  kojinData as Work,
  jinseiData as Work,
  chaData as Work,
  ikiData as Work,
  tetsugakuData as Work,
  doryokuData as Work,
  jikeiData as Work,
  aiData as Work,
  bigakuData as Work,
  soutaiData as Work,
  shousatData as Work,
  leonardoData as Work,
  waldenData as Work,
  gendairongoData as Work,
  pascalData as Work,
  faustData as Work,
  rongomonoData as Work,
  chumonnoData as Work,
  gaucheData as Work,
  mikanData as Work,
  torokkoData as Work,
  // 超短編作品
  haeData as Work,
  saigonoData as Work,
  dendenData as Work,
  majutsuData as Work,
  momotaroData as Work,
  gyofukukiData as Work,
  ushitsubakiData as Work,
  meijindenData as Work,
  yamanashiData as Work,
  hazakuraData as Work,
  // 新規追加作品
  yaginoutaData as Work,
  fukuoData as Work,
  // 超短編作品（追加バッチ）
  budouData as Work,
  asaData as Work,
  cementData as Work,
  matsuData as Work,
  senninData as Work,
  kitsuneData as Work,
  amedamaData as Work,
  sarukaniData as Work,
  // 新規追加作品（5作品）
  aruahouData as Work,
  shiseiData as Work,
  gekashitsuData as Work,
  kshotenData as Work,
  akairousokuData as Work,
  // 短編作品（追加バッチ2）
  chikukendanData as Work,
  ougonfukeiData as Work,
  toujurouData as Work,
  akaifuneData as Work,
  katachiData as Work,
  // 源氏物語（与謝野晶子訳）01〜33
  genji01Data as Work,
  genji02Data as Work,
  genji03Data as Work,
  genji04Data as Work,
  genji05Data as Work,
  genji06Data as Work,
  genji07Data as Work,
  genji08Data as Work,
  genji09Data as Work,
  genji10Data as Work,
  genji11Data as Work,
  genji12Data as Work,
  genji13Data as Work,
  genji14Data as Work,
  genji15Data as Work,
  genji16Data as Work,
  genji17Data as Work,
  genji18Data as Work,
  genji19Data as Work,
  genji20Data as Work,
  genji21Data as Work,
  genji22Data as Work,
  genji23Data as Work,
  genji24Data as Work,
  genji25Data as Work,
  genji26Data as Work,
  genji27Data as Work,
  genji28Data as Work,
  genji29Data as Work,
  genji30Data as Work,
  genji31Data as Work,
  genji32Data as Work,
  genji33Data as Work,
];

/** sectionsを除外した軽量Work */
function stripSections(w: Work): WorkMeta {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { sections, ...meta } = w;
  return meta;
}

export function getAllWorks(): WorkMeta[] {
  return works.map(stripSections);
}

/** sections付きの完全データ（読書ページ専用） */
export function getWorkFull(workId: string): Work | undefined {
  return works.find((w) => w.work_id === workId);
}

export function getWork(workId: string): WorkMeta | undefined {
  const w = works.find((w) => w.work_id === workId);
  return w ? stripSections(w) : undefined;
}

export function getPunchline(punchlineId: string): (Punchline & { work: WorkMeta }) | undefined {
  for (const work of works) {
    const pl = work.punchlines.find((p) => p.id === punchlineId);
    if (pl) return { ...pl, work: stripSections(work) };
  }
  // opening パンチラインを検索
  if (punchlineId.endsWith("-opening")) {
    const openings = getOpeningSentences();
    return openings.find((o) => o.id === punchlineId);
  }
  return undefined;
}

/** 全パンチラインを取得（書きだしパンチライン含む） */
export function getAllPunchlines(): (Punchline & { work: WorkMeta })[] {
  const regular = works.flatMap((work) => {
    const meta = stripSections(work);
    return work.punchlines.map((pl) => ({ ...pl, work: meta }));
  });
  const openings = getOpeningSentences();
  return [...regular, ...openings];
}

/** 指定パンチラインの前後を取得（フィード順） */
export function getAdjacentPunchlines(currentId: string): {
  prev: (Punchline & { work: WorkMeta }) | null;
  next: (Punchline & { work: WorkMeta }) | null;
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
): (Punchline & { work: WorkMeta })[] {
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
): (Punchline & { work: WorkMeta })[] {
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
  punchlines: (Punchline & { work: WorkMeta })[];
}

/** 作家情報マスター */
const authorInfoMap = authorsData as Record<string, AuthorInfo>;

/** 作家情報を取得 */
export function getAuthorInfo(name: string): AuthorInfo | undefined {
  return authorInfoMap[name];
}

/** 全作家情報を取得 */
export function getAllAuthors(): { name: string; info: AuthorInfo | undefined; works: WorkMeta[] }[] {
  const map = new Map<string, WorkMeta[]>();
  for (const w of works) {
    const list = map.get(w.author) || [];
    list.push(stripSections(w));
    map.set(w.author, list);
  }
  return Array.from(map.entries())
    .map(([name, ws]) => ({
      name,
      info: authorInfoMap[name],
      // Sort works by work_id for series ordering (e.g., genji_01, genji_02...)
      works: ws.sort((a, b) => a.work_id.localeCompare(b.work_id)),
    }))
    .sort((a, b) => {
      const kanaA = a.info?.name_kana ?? a.name;
      const kanaB = b.info?.name_kana ?? b.name;
      return kanaA.localeCompare(kanaB, "ja");
    });
}

/** ジャンルで作品をフィルタ */
/** 文字数範囲で作品を取得 */
export function getWorksByCharRange(min: number, max: number): WorkMeta[] {
  return works
    .filter((w) => w.char_count >= min && w.char_count <= max)
    .map(stripSections);
}

export function getWorksByGenre(genre: string): WorkMeta[] {
  return works.filter((w) => w.genre === genre).map(stripSections);
}

/** 全ジャンルとその作品数 */
export function getGenreSummary(): { genre: string; count: number; color: string }[] {
  const genreColors: Record<string, string> = {
    "小説": "#74B9FF", "童話": "#FDCB6E", "エッセイ": "#55EFC4",
    "評論・思想": "#A29BFE", "詩": "#FD79A8", "戯曲": "#FF9F43",
  };
  const counts: Record<string, number> = {};
  for (const w of works) counts[w.genre] = (counts[w.genre] || 0) + 1;
  return Object.entries(counts)
    .map(([genre, count]) => ({ genre, count, color: genreColors[genre] || "#aaa" }))
    .sort((a, b) => b.count - a.count);
}

/** 作者ごとに作品をグループ化 */
export function getWorksByAuthor(): { author: string; works: WorkMeta[] }[] {
  const map = new Map<string, WorkMeta[]>();
  for (const w of works) {
    const list = map.get(w.author) || [];
    list.push(stripSections(w));
    map.set(w.author, list);
  }
  return Array.from(map.entries())
    .map(([author, ws]) => ({ author, works: ws }))
    .sort((a, b) => b.works.length - a.works.length);
}

/** 各作品の書き出しの一文を抽出 */
export function getOpeningSentences(): (Punchline & { work: WorkMeta })[] {
  return works.map((work) => {
    const firstSection = work.sections[0];
    if (!firstSection) return null;
    let text = (firstSection.readable || firstSection.original || "").trim();
    // ヘッダー・タイトル行を除去してから本文を抽出
    // markdownヘッダー、作品タイトル、作者名、章番号（一、二...）、「はしがき」等をスキップ
    const lines = text.split("\n");
    const bodyLines: string[] = [];
    let foundBody = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (!foundBody) {
        // 空行、markdownヘッダー、短いタイトル行をスキップ
        if (
          trimmed === "" ||
          trimmed.startsWith("#") ||
          trimmed === work.title ||
          trimmed === work.author ||
          trimmed === "はしがき" ||
          /^[一二三四五六七八九十]+$/.test(trimmed) ||
          (/^[一二三四五六七八九十]+\s/.test(trimmed) && trimmed.length < 15)
        ) continue;
        foundBody = true;
      }
      bodyLines.push(line);
    }
    text = bodyLines.join("\n").trim();
    // 最初の句点（。）までを抽出。なければ最初の60文字
    const match = text.match(/^[\s\S]*?。/);
    let opening = match ? match[0].replace(/\n/g, "") : text.replace(/\n/g, "").slice(0, 60);
    // 60字超の場合は最初の読点（、）か60字で切って「……」を付加
    if (opening.length > 60) {
      const commaIdx = opening.indexOf("、", 20);
      if (commaIdx > 0 && commaIdx <= 55) {
        opening = opening.slice(0, commaIdx + 1) + "……";
      } else {
        opening = opening.slice(0, 57) + "……";
      }
    }
    return {
      id: `${work.work_id}-opening`,
      text: opening,
      emotion: "冒頭",
      situation: "書き出し",
      impact_type: "驚き" as const,
      position: "冒頭" as const,
      context_hint: `${work.title}の書き出し`,
      explanation: "",
      hook: "",
      gradient: work.gradient,
      work: stripSections(work),
    };
  }).filter(Boolean) as (Punchline & { work: WorkMeta })[];
}

/**
 * ひとふみのタグを解決する。
 * JSONに明示的な tags があればそれを使い、なければ impact_type / position から自動生成。
 *
 * 新しいテーマを追加するには:
 * 1. 対象のひとふみのJSONに tags: ["新テーマ"] を追加（または既存フィールドからのマッピングを下に追加）
 * 2. SHELF_DEFINITIONS に { title: "棚名", tag: "新テーマ" } を追加
 */
function resolveTags(p: Punchline): string[] {
  // 明示的タグをベースにしつつ、棚用タグは常に自動付与する
  const tags: string[] = p.tags && p.tags.length > 0 ? [...p.tags] : [];
  // impact_type からタグを生成
  if (typeof p.impact_type === "string") {
    if (p.impact_type.includes("驚き") && !tags.includes("ハッとする")) tags.push("ハッとする");
    if (p.impact_type.includes("問い") && !tags.includes("考えたくなる")) tags.push("考えたくなる");
    if (p.impact_type.includes("共感") && !tags.includes("共感")) tags.push("共感");
  }
  // position からタグを生成
  if (p.position === "終盤" || p.position === "ラスト" || p.position === "ラスト直前" || p.position === "ラスト手前") {
    if (!tags.includes("クライマックス")) tags.push("クライマックス");
  }
  return tags;
}

/** タグでフィルタしたひとふみを取得 */
export function getPunchlinesByTag(tag: string): (Punchline & { work: WorkMeta })[] {
  return getAllPunchlines().filter((p) => resolveTags(p).includes(tag));
}

/**
 * 棚の定義。テーマを増やすにはここに1行追加するだけ。
 * tag が null の場合は全ひとふみが対象（日替わり棚用）。
 */
const SHELF_DEFINITIONS: { title: string; tag: string | null }[] = [
  { title: "今日のひとふみ", tag: null },
  { title: "ハッとするひとふみ", tag: "ハッとする" },
  { title: "考えたくなるひとふみ", tag: "考えたくなる" },
  { title: "クライマックスのひとふみ", tag: "クライマックス" },
];

export function getAutoShelves(): AutoShelf[] {
  // 書きだしのひとふみ（冒頭）は棚から除外
  const all = getAllPunchlines().filter((p) => p.position !== "冒頭");

  return SHELF_DEFINITIONS.map((def) => ({
    title: def.title,
    punchlines: def.tag ? all.filter((p) => resolveTags(p).includes(def.tag!)) : all,
  }));
}
