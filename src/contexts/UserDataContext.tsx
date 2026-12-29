"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import * as storage from "@/lib/storage";
import type { HistoryEntry, ReadingProgress, Bookmark } from "@/lib/storage";

interface UserData {
  /** Whether localStorage data has been loaded (false during SSR/hydration) */
  isLoaded: boolean;
  favorites: string[];
  history: HistoryEntry[];
  readWorks: string[];
  readingProgress: ReadingProgress[];
  bookmarks: Bookmark[];
  bookshelf: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  addHistory: (punchlineId: string, workId: string) => void;
  addReadWork: (workId: string) => void;
  getWorkProgress: (workId: string) => ReadingProgress | undefined;
  saveReadingProgress: (progress: ReadingProgress) => void;
  /** Re-read readingProgress from localStorage (picks up direct writes) */
  syncReadingProgress: () => void;
  getWorkBookmarks: (workId: string) => Bookmark[];
  addBookmark: (bookmark: Omit<Bookmark, "id" | "createdAt">) => Bookmark | null;
  updateBookmarkNote: (id: string, note: string) => void;
  removeBookmark: (id: string) => void;
  isInBookshelf: (workId: string) => boolean;
  toggleBookshelf: (workId: string) => void;
  /** 端末の記録を読み直す（ほかの端末の記録を入れたあとに呼ぶ） */
  reload: () => void;
}

const UserDataContext = createContext<UserData>({
  isLoaded: false,
  favorites: [],
  history: [],
  readWorks: [],
  readingProgress: [],
  bookmarks: [],
  bookshelf: [],
  isFavorite: () => false,
  toggleFavorite: () => {},
  addHistory: () => {},
  addReadWork: () => {},
  getWorkProgress: () => undefined,
  saveReadingProgress: () => {},
  syncReadingProgress: () => {},
  getWorkBookmarks: () => [],
  addBookmark: () => null,
  updateBookmarkNote: () => {},
  removeBookmark: () => {},
  isInBookshelf: () => false,
  toggleBookshelf: () => {},
  reload: () => {},
});

export function UserDataProvider({ children }: { children: ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [readWorks, setReadWorks] = useState<string[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgress[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [bookshelf, setBookshelf] = useState<string[]>([]);

  const reload = useCallback(() => {
    setFavorites(storage.getFavorites());
    setHistory(storage.getHistory());
    setReadWorks(storage.getReadWorks());
    setReadingProgress(storage.getReadingProgress());
    setBookmarks(storage.getBookmarks());
    setBookshelf(storage.getBookshelf());
    setIsLoaded(true);
  }, []);

  // Hydrate from localStorage after mount
  useEffect(() => {
    reload();
  }, [reload]);

  const isFavorite = useCallback(
    (id: string) => favorites.includes(id),
    [favorites],
  );

  const toggleFavorite = useCallback((id: string) => {
    const next = storage.toggleFavorite(id);
    setFavorites(next);
  }, []);

  const addHistory = useCallback((punchlineId: string, workId: string) => {
    const next = storage.addHistory(punchlineId, workId);
    setHistory(next);
  }, []);

  const addReadWork = useCallback((workId: string) => {
    const next = storage.addReadWork(workId);
    setReadWorks(next);
  }, []);

  const getWorkProgress = useCallback(
    (workId: string) => readingProgress.find((p) => p.workId === workId),
    [readingProgress],
  );

  const saveReadingProgressCb = useCallback((progress: ReadingProgress) => {
    const next = storage.saveReadingProgress(progress);
    setReadingProgress(next);
  }, []);

  const syncReadingProgress = useCallback(() => {
    setReadingProgress(storage.getReadingProgress());
  }, []);

  // Auto-sync readingProgress from localStorage on every route change
  // This picks up direct localStorage writes from ReadingView
  const pathname = usePathname();
  useEffect(() => {
    setReadingProgress(storage.getReadingProgress());
  }, [pathname]);

  const getWorkBookmarksCb = useCallback(
    (workId: string) => bookmarks.filter((b) => b.workId === workId),
    [bookmarks],
  );

  const addBookmarkCb = useCallback((bookmark: Omit<Bookmark, "id" | "createdAt">) => {
    const next = storage.addBookmark(bookmark);
    setBookmarks(next);
    return next[0] ?? null;
  }, []);

  const updateBookmarkNoteCb = useCallback((id: string, note: string) => {
    const next = storage.updateBookmarkNote(id, note);
    setBookmarks(next);
  }, []);

  const removeBookmarkCb = useCallback((id: string) => {
    const next = storage.removeBookmark(id);
    setBookmarks(next);
  }, []);

  const isInBookshelf = useCallback(
    (workId: string) => bookshelf.includes(workId),
    [bookshelf],
  );

  const toggleBookshelfCb = useCallback((workId: string) => {
    const next = storage.toggleBookshelf(workId);
    setBookshelf(next);
  }, []);

  return (
    <UserDataContext value={{
      isLoaded,
      favorites,
      history,
      readWorks,
      readingProgress,
      bookmarks,
      isFavorite,
      toggleFavorite,
      addHistory,
      addReadWork,
      getWorkProgress,
      saveReadingProgress: saveReadingProgressCb,
      syncReadingProgress,
      getWorkBookmarks: getWorkBookmarksCb,
      addBookmark: addBookmarkCb,
      updateBookmarkNote: updateBookmarkNoteCb,
      removeBookmark: removeBookmarkCb,
      bookshelf,
      isInBookshelf,
      toggleBookshelf: toggleBookshelfCb,
      reload,
    }}>
      {children}
    </UserDataContext>
  );
}

export function useUserData() {
  return useContext(UserDataContext);
}
