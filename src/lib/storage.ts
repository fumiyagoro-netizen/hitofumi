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

const MAX_HISTORY = 200;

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
