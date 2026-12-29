/**
 * 読書の記録（栞・付箋・お気に入り・本棚・履歴など）を、ほかのブラウザや端末へ移す。
 *
 * 記録はこの端末のブラウザの中にだけある（サーバーには置いていない）。iPhone では、ホーム画面に追加した
 * ひとふみと Safari の記録が別々になるので、文字にしてコピーし、移したい先で貼り付けてもらう。
 *
 * 入れるときは足し合わせるだけで、もとからある記録は消さない。同じものを2度入れても何も変わらない。
 */
import type { Bookmark, HistoryEntry, ReadingProgress, Shiori } from "@/lib/storage";
import { MAX_HISTORY } from "@/lib/storage";

const PREFIX = "hitofumi:";
const START = "hitofumi1:";
const END = ":end";

export interface Records {
  favorites: string[];
  bookshelf: string[];
  readWorks: string[];
  history: HistoryEntry[];
  readingProgress: ReadingProgress[];
  shiori: Shiori[];
  bookmarks: Bookmark[];
  dwellTime: Record<string, number>;
}

type Key = keyof Records;
const KEYS: Key[] = ["favorites", "bookshelf", "readWorks", "history", "readingProgress", "shiori", "bookmarks", "dwellTime"];

// ---------------------------------------------------------------------------
// 形を確かめる（壊れた記録を1件でも入れると、全部のページが開けなくなるため）
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;

const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** 章・行・字の位置。小数や負の数が入ると、その作品の読む画面が開けなくなる */
const isPlace = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isText = (v: unknown): v is string => typeof v === "string";
const isKind = (v: unknown) => v === "readable" || v === "original";
const isMaybe = (v: unknown, test: (v: unknown) => boolean) => v == null || test(v);
const isContext = (v: unknown) => isObject(v) && isText(v.before) && isText(v.after);

const isHistory = (v: unknown): v is HistoryEntry =>
  isObject(v) && isId(v.punchlineId) && isId(v.workId) && isNumber(v.timestamp);

const isProgress = (v: unknown): v is ReadingProgress =>
  isObject(v) &&
  isId(v.workId) &&
  isNumber(v.page) &&
  isNumber(v.totalPages) &&
  isText(v.direction) &&
  isMaybe(v.sectionIndex, isPlace) &&
  isMaybe(v.scrollRatio, isNumber);

const isShiori = (v: unknown): v is Shiori =>
  isObject(v) &&
  isId(v.workId) &&
  isKind(v.text) &&
  isPlace(v.sectionIndex) &&
  isPlace(v.line) &&
  isPlace(v.offset) &&
  isText(v.excerpt) &&
  isMaybe(v.lead, isText) &&
  isMaybe(v.ratio, isNumber) &&
  isMaybe(v.context, isContext);

const isRange = (v: unknown) =>
  isObject(v) && isKind(v.text) && isPlace(v.startLine) && isPlace(v.start) && isPlace(v.endLine) && isPlace(v.end);

const isBookmark = (v: unknown): v is Bookmark =>
  isObject(v) &&
  isText(v.id) &&
  v.id.length > 0 &&
  isId(v.workId) &&
  isPlace(v.sectionIndex) &&
  isPlace(v.charOffset) &&
  isText(v.excerpt) &&
  isText(v.note) &&
  isNumber(v.createdAt) &&
  isMaybe(v.range, isRange) &&
  isMaybe(v.context, isContext);

const list = <T,>(v: unknown, test: (v: unknown) => v is T): T[] => (Array.isArray(v) ? v.filter(test) : []);

function clean(raw: Raw): Records {
  return {
    favorites: list(raw.favorites, isId),
    bookshelf: list(raw.bookshelf, isId),
    readWorks: list(raw.readWorks, isId),
    history: list(raw.history, isHistory),
    readingProgress: list(raw.readingProgress, isProgress),
    shiori: list(raw.shiori, isShiori),
    bookmarks: list(raw.bookmarks, isBookmark),
    dwellTime: isObject(raw.dwellTime)
      ? Object.fromEntries(Object.entries(raw.dwellTime).filter((e): e is [string, number] => isId(e[0]) && isNumber(e[1])))
      : {},
  };
}

// ---------------------------------------------------------------------------
// 文字にする・文字から戻す
// ---------------------------------------------------------------------------

/** この端末の記録。中身は確かめず、あるものをそのまま返す（ここで落とすと、入れたときに自分の付箋が消える） */
function readRecords(): Records {
  const read = (key: Key): unknown => {
    try {
      return JSON.parse(localStorage.getItem(PREFIX + key) ?? "null");
    } catch {
      return null;
    }
  };
  const all = <T,>(key: Key): T[] => {
    const v = read(key);
    return Array.isArray(v) ? v : [];
  };
  const dwellTime = read("dwellTime");
  return {
    favorites: all("favorites"),
    bookshelf: all("bookshelf"),
    readWorks: all("readWorks"),
    history: all("history"),
    readingProgress: all("readingProgress"),
    shiori: all("shiori"),
    bookmarks: all("bookmarks"),
    dwellTime: isObject(dwellTime) ? (dwellTime as Record<string, number>) : {},
  };
}

/** この端末の記録を、コピーできる文字にする（メールやメモを通しても壊れないよう、英数字だけにする） */
export function exportRecords(): string {
  const bytes = new TextEncoder().encode(JSON.stringify(readRecords()));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `ひとふみの記録\n${START}${btoa(binary)}${END}`;
}

/** 貼り付けた文字から記録を取り出す。ひとふみの記録でない・途中で切れているときは null */
export function parseRecords(text: string): Records | null {
  // 途中で切れた文字のあとに、もう一度貼り付けられていることがあるので、後ろから順に試す
  for (const part of text.split(START).slice(1).reverse()) {
    const to = part.indexOf(END);
    const found = to < 0 ? null : decode(part.slice(0, to));
    if (found) return found;
  }
  return null;
}

function decode(code: string): Records | null {
  try {
    // メールやメモを通ると、改行や引用の印（>）が入ることがある
    const binary = atob(code.replace(/[^A-Za-z0-9+/=]/g, ""));
    const raw: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    // 記録の入れ物がひとつでも欠けていたら、入れない
    if (!isObject(raw) || KEYS.some((key) => (key === "dwellTime" ? !isObject(raw[key]) : !Array.isArray(raw[key])))) return null;
    return clean(raw);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 足し合わせる
// ---------------------------------------------------------------------------

const union = (mine: string[], theirs: string[]) => [...new Set([...mine, ...theirs])];

/**
 * 作品（一文）ごとに1つだけ残す。どこまで読んだか（ratio）が両方にあれば先まで読んだほう、なければ新しいほう。
 * 新しいほうだけで決めると、移す先で少し開いただけの本が、もとの深い栞を消してしまう
 */
function pickOne<T>(all: T[], id: (v: T) => string, time: (v: T) => number, ratio: (v: T) => number | null | undefined = () => null): T[] {
  const kept = new Map<string, T>();
  for (const v of all) {
    const now = kept.get(id(v));
    const [a, b] = [ratio(v), now && ratio(now)];
    if (!now || (a != null && b != null && a !== b ? a > b : time(v) > time(now))) kept.set(id(v), v);
  }
  return [...kept.values()].sort((a, b) => time(b) - time(a));
}

/** 縦読みの古い記録には scrollRatio がなく、ページの番号だけがある */
const progressRatio = (p: ReadingProgress) =>
  p.scrollRatio ?? (p.direction === "vertical" && p.totalPages > 1 ? p.page / (p.totalPages - 1) : null);

/** 同じ付箋のメモが違っていたら、どちらが新しいか分からないので両方残す */
function mergeNote(mine: string, theirs: string): string {
  if (mine.includes(theirs)) return mine;
  return theirs.includes(mine) ? theirs : `${mine}\n${theirs}`;
}

function mergeBookmarks(mine: Bookmark[], theirs: Bookmark[]): Bookmark[] {
  const kept = new Map(mine.map((b) => [b.id, b]));
  for (const b of theirs) {
    const now = kept.get(b.id);
    kept.set(b.id, now ? { ...now, note: mergeNote(now.note, b.note) } : b);
  }
  return [...kept.values()].sort((a, b) => b.createdAt - a.createdAt);
}

function merge(mine: Records, theirs: Records): Records {
  const dwellTime = { ...mine.dwellTime };
  for (const [id, ms] of Object.entries(theirs.dwellTime)) dwellTime[id] = Math.max(dwellTime[id] ?? 0, ms);
  return {
    favorites: union(mine.favorites, theirs.favorites),
    bookshelf: union(mine.bookshelf, theirs.bookshelf),
    readWorks: union(mine.readWorks, theirs.readWorks),
    history: pickOne([...mine.history, ...theirs.history], (h) => h.punchlineId, (h) => h.timestamp).slice(0, MAX_HISTORY),
    readingProgress: pickOne([...mine.readingProgress, ...theirs.readingProgress], (p) => p.workId, (p) => p.updatedAt ?? 0, progressRatio),
    shiori: pickOne([...mine.shiori, ...theirs.shiori], (s) => s.workId, (s) => s.updatedAt ?? 0, (s) => s.ratio),
    bookmarks: mergeBookmarks(mine.bookmarks, theirs.bookmarks),
    dwellTime,
  };
}

/**
 * 貼り付けた記録を、この端末の記録に足す。
 * added = 足した / same = もう全部入っていた / failed = 書けなかった（空きが足りないなど。全部を元に戻す）
 */
export function importRecords(theirs: Records): "added" | "same" | "failed" {
  const mine = readRecords();
  const next = merge(mine, theirs);
  if (KEYS.every((key) => JSON.stringify(next[key]) === JSON.stringify(mine[key]))) return "same";
  const before = new Map<Key, string | null>();
  try {
    for (const key of KEYS) before.set(key, localStorage.getItem(PREFIX + key));
    for (const key of KEYS) {
      const value = JSON.stringify(next[key]);
      localStorage.setItem(PREFIX + key, value);
      if (localStorage.getItem(PREFIX + key) !== value) throw new Error(key);
    }
    return "added";
  } catch {
    for (const [key, value] of before) {
      try {
        if (value === null) localStorage.removeItem(PREFIX + key);
        else localStorage.setItem(PREFIX + key, value);
      } catch {
        // 元の大きさに戻すだけなので、ここでは起きないはず
      }
    }
    return "failed";
  }
}

/** 「栞 3・付箋 12…」と見せるための数（0件のものは出さない） */
export function describeRecords(records: Records): { label: string; count: number }[] {
  return [
    { label: "栞", count: records.shiori.length },
    { label: "付箋", count: records.bookmarks.length },
    { label: "お気に入り", count: records.favorites.length },
    { label: "本棚", count: records.bookshelf.length },
    { label: "読んだ作品", count: records.readWorks.length },
    { label: "履歴", count: records.history.length },
  ].filter((r) => r.count > 0);
}
