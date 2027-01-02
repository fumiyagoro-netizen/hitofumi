/** 一文のページが、あとから読み込むデータ（ブラウザ側） */
import type { FeedData, FeedItem, Haikei } from "@/types/content";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

const FEED_URL = "/data/feed.json";

function toFeedItems(d: FeedData): FeedItem[] {
  return d.punchlines.map(({ w, ...punchline }) => ({ punchline, work: d.works[w] }));
}

let feed: Promise<FeedItem[]> | null = null;
let feedItems: FeedItem[] | null = null;

/** もう読み込んである全部の一文。「戻る」で一覧に帰ったとき、待たずに前と同じ画面を出すために使う */
export function readyFeed(): FeedItem[] | null {
  return feedItems;
}

/** 全部の一文。一度読み込んだら使い回す（失敗したら、次に呼ばれたときに読み直す） */
export function loadFeed(): Promise<FeedItem[]> {
  feed ??= getJson<FeedData>(FEED_URL)
    .then((d) => (feedItems = toFeedItems(d)))
    .catch((e) => {
      feed = null;
      throw e;
    });
  return feed;
}

/**
 * 前に開いたときの全部の一文（public/sw.js が端末に控えた物）。通信を待たないが、最新とは限らない。
 * お気に入りや検索で使うと、新しい一文が抜けるので、トップの一文を早く出すためだけに使う
 */
export async function loadKeptFeed(): Promise<FeedItem[]> {
  const kept = await caches.match(FEED_URL);
  if (!kept) throw new Error(`${FEED_URL}: 控えがない`);
  return toFeedItems(await kept.json());
}

let sources: Promise<Record<string, string>> | null = null;
let sourceSentences: Record<string, string> | null = null;

/** もう読み込んである原文 */
export function readySources(): Record<string, string> | null {
  return sourceSentences;
}

/** 読みやすく直した一文の、もとの文（一文の id → もとの文）。検索の画面で使う */
export function loadSources(): Promise<Record<string, string>> {
  sources ??= getJson<Record<string, string>>("/data/genbun.json")
    .then((d) => (sourceSentences = d))
    .catch((e) => {
      sources = null;
      throw e;
    });
  return sources;
}

const haikei = new Map<string, Promise<Record<string, Haikei>>>();

/** その作品の、一文の背景 */
export function loadHaikei(workId: string): Promise<Record<string, Haikei>> {
  let p = haikei.get(workId);
  if (!p) {
    p = getJson<Record<string, Haikei>>(`/data/haikei/${workId}`).catch((e) => {
      haikei.delete(workId);
      throw e;
    });
    haikei.set(workId, p);
  }
  return p;
}

/** 一文のページの番地にこれを付けると、意味と背景の板が開いた形で始まる（トップの「意味と背景」から来たとき） */
export const HAIKEI_HASH = "haikei";

/** ふつうの一文か。書きだしの一文（作品の最初の文をそのまま取ったもの）には、短い解説と原文を見せる */
export function hasHaikei(punchlineId: string): boolean {
  return !punchlineId.endsWith("-opening");
}
