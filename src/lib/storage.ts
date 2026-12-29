const PREFIX = "hitofumi:";

function getItem<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function setItem<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // QuotaExceeded or private browsing — silently ignore
  }
}

// ---------------------------------------------------------------------------
// Favorites (punchline IDs)
// ---------------------------------------------------------------------------

export function getFavorites(): string[] {
  return getItem<string[]>("favorites", []);
}

export function setFavorites(ids: string[]): void {
  setItem("favorites", ids);
}

export function toggleFavorite(id: string): string[] {
  const favs = getFavorites();
  const next = favs.includes(id) ? favs.filter((f) => f !== id) : [id, ...favs];
  setFavorites(next);
  return next;
}

// ---------------------------------------------------------------------------
// Reading history
// ---------------------------------------------------------------------------

export interface HistoryEntry {
  punchlineId: string;
  workId: string;
  timestamp: number;
}

export const MAX_HISTORY = 200;

export function getHistory(): HistoryEntry[] {
  return getItem<HistoryEntry[]>("history", []);
}

export function addHistory(punchlineId: string, workId: string): HistoryEntry[] {
  const history = getHistory().filter((h) => h.punchlineId !== punchlineId);
  const entry: HistoryEntry = { punchlineId, workId, timestamp: Date.now() };
  const next = [entry, ...history].slice(0, MAX_HISTORY);
  setItem("history", next);
  return next;
}

// ---------------------------------------------------------------------------
// Read works (work IDs the user has started reading)
// ---------------------------------------------------------------------------

export function getReadWorks(): string[] {
  return getItem<string[]>("readWorks", []);
}

export function addReadWork(workId: string): string[] {
  const list = getReadWorks();
  if (list.includes(workId)) return list;
  const next = [workId, ...list];
  setItem("readWorks", next);
  return next;
}

// ---------------------------------------------------------------------------
// Reading progress (page-level tracking per work)
// ---------------------------------------------------------------------------

export interface ReadingProgress {
  workId: string;
  /** Current page index (0-based) */
  page: number;
  /** Total pages in the current reading session */
  totalPages: number;
  /** "horizontal" | "vertical" */
  direction: string;
  /** Section index for horizontal mode */
  sectionIndex?: number;
  /** Scroll position ratio (0-1) for horizontal mode */
  scrollRatio?: number;
  updatedAt: number;
}

export function getReadingProgress(): ReadingProgress[] {
  return getItem<ReadingProgress[]>("readingProgress", []);
}

export function getWorkProgress(workId: string): ReadingProgress | undefined {
  return getReadingProgress().find((p) => p.workId === workId);
}

export function saveReadingProgress(progress: ReadingProgress): ReadingProgress[] {
  const list = getReadingProgress().filter((p) => p.workId !== progress.workId);
  const next = [{ ...progress, updatedAt: Date.now() }, ...list];
  setItem("readingProgress", next);
  return next;
}

// ---------------------------------------------------------------------------
// 栞（読みかけの場所。1冊に1本。読む画面を離れたときに自動で挟まる）
// ---------------------------------------------------------------------------

export interface Shiori {
  workId: string;
  /** 挟んだときに読んでいた本文（読みやすく版か原文か） */
  text: "readable" | "original";
  sectionIndex: number;
  /** 行（本文を改行で分けた番号） */
  line: number;
  /** 行の中の位置（元の文字列で数える。ルビの読みも数える） */
  offset: number;
  /** そこから先の見えている字（本文が変わったときに探し直す・作品ページに出す） */
  excerpt: string;
  /** 作品ページに出す書き出し（文の頭から。文の途中なら「…」から） */
  lead?: string;
  /** 作品の中のどこまで読んだか（0〜1。「読んだところ」の％） */
  ratio?: number;
  /** そこから前の字と、そこから先の字（行の終わりに挟まると excerpt が「った。」だけになるので、次の行の字も） */
  context?: { before: string; after: string };
  updatedAt: number;
}

export function getShioris(): Shiori[] {
  return getItem<Shiori[]>("shiori", []);
}

export function getShiori(workId: string): Shiori | undefined {
  return getShioris().find((s) => s.workId === workId);
}

const SHIORI_EVENT = "hitofumi:shiori";

export function saveShiori(shiori: Omit<Shiori, "updatedAt">): Shiori {
  const next = { ...shiori, updatedAt: Date.now() };
  setItem("shiori", [next, ...getShioris().filter((s) => s.workId !== shiori.workId)]);
  window.dispatchEvent(new Event(SHIORI_EVENT));
  return next;
}

export function removeShiori(workId: string): void {
  setItem("shiori", getShioris().filter((s) => s.workId !== workId));
  window.dispatchEvent(new Event(SHIORI_EVENT));
}

/** 栞が変わったら呼ぶ（useSyncExternalStore 用） */
export function subscribeShiori(onChange: () => void): () => void {
  window.addEventListener(SHIORI_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SHIORI_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** 栞をまとめて書きかえたとき（記録を移したとき）に、開いている画面へ知らせる */
export function notifyShiori(): void {
  window.dispatchEvent(new Event(SHIORI_EVENT));
}

/** 保存している栞の生の文字列（変わったかどうかを比べるため） */
export function shioriSnapshot(): string | null {
  try {
    return localStorage.getItem(PREFIX + "shiori");
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Bookmarks / sticky notes (付箋)
// ---------------------------------------------------------------------------

export interface Bookmark {
  id: string;
  workId: string;
  sectionIndex: number;
  /** Character offset within the section text */
  charOffset: number;
  /** Short excerpt of the bookmarked text */
  excerpt: string;
  /**
   * 貼った位置（2026-12 からの付箋）。貼ったときに表示していた本文（読みやすく／原文）の、
   * 行の番号と行の中の位置（ルビの読みも数えた元の文字列での位置）。end は含まない
   */
  range?: {
    text: "readable" | "original";
    startLine: number;
    start: number;
    endLine: number;
    end: number;
  };
  /** 前後の見えている字（本文の言い回しを直したあとも、同じ所を見分けるために。2026-12 の終わりから） */
  context?: { before: string; after: string };
  /** User's note */
  note: string;
  createdAt: number;
}

/** 超えると古い付箋から消えるので、ふつうに使って届かない数にしておく（1枚は多くて1KBほど） */
const MAX_BOOKMARKS = 3000;

export function getBookmarks(): Bookmark[] {
  return getItem<Bookmark[]>("bookmarks", []);
}

export function getWorkBookmarks(workId: string): Bookmark[] {
  return getBookmarks().filter((b) => b.workId === workId);
}

export function addBookmark(bookmark: Omit<Bookmark, "id" | "createdAt">): Bookmark[] {
  const all = getBookmarks();
  const entry: Bookmark = {
    ...bookmark,
    id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
  };
  const next = [entry, ...all].slice(0, MAX_BOOKMARKS);
  setItem("bookmarks", next);
  return next;
}

export function updateBookmarkNote(id: string, note: string): Bookmark[] {
  const all = getBookmarks().map((b) =>
    b.id === id ? { ...b, note } : b
  );
  setItem("bookmarks", all);
  return all;
}

export function removeBookmark(id: string): Bookmark[] {
  const next = getBookmarks().filter((b) => b.id !== id);
  setItem("bookmarks", next);
  return next;
}

// ---------------------------------------------------------------------------
// Bookshelf / マイ本棚 (work IDs)
// ---------------------------------------------------------------------------

export function getBookshelf(): string[] {
  return getItem<string[]>("bookshelf", []);
}

export function setBookshelf(ids: string[]): void {
  setItem("bookshelf", ids);
}

export function toggleBookshelf(workId: string): string[] {
  const shelf = getBookshelf();
  const next = shelf.includes(workId) ? shelf.filter((id) => id !== workId) : [workId, ...shelf];
  setBookshelf(next);
  return next;
}

export function isInBookshelf(workId: string): boolean {
  return getBookshelf().includes(workId);
}

// ---------------------------------------------------------------------------
// Dwell time tracking (punchlineId → total milliseconds)
// ---------------------------------------------------------------------------

export function getDwellTimes(): Record<string, number> {
  return getItem<Record<string, number>>("dwellTime", {});
}

export function addDwellTime(punchlineId: string, ms: number): void {
  const times = getDwellTimes();
  times[punchlineId] = (times[punchlineId] ?? 0) + ms;
  setItem("dwellTime", times);
}
