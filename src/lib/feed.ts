/** 一文のページが、あとから読み込むデータ（ブラウザ側） */
import type { FeedData, FeedItem, Haikei } from "@/types/content";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

let feed: Promise<FeedItem[]> | null = null;

/** 全部の一文。一度読み込んだら使い回す（失敗したら、次に呼ばれたときに読み直す） */
export function loadFeed(): Promise<FeedItem[]> {
  feed ??= getJson<FeedData>("/data/feed.json")
    .then((d) => d.punchlines.map(({ w, ...punchline }) => ({ punchline, work: d.works[w] })))
    .catch((e) => {
      feed = null;
      throw e;
    });
  return feed;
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
