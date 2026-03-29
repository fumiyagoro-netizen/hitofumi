"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import * as storage from "@/lib/storage";
import type { HistoryEntry, ReadingProgress, Bookmark, Theme } from "@/lib/storage";

interface UserData {
  favorites: string[];
  history: HistoryEntry[];
  readWorks: string[];
  readingProgress: ReadingProgress[];
  bookmarks: Bookmark[];
  theme: Theme;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  toggleTheme: () => void;
  addHistory: (punchlineId: string, workId: string) => void;
  addReadWork: (workId: string) => void;
  getWorkProgress: (workId: string) => ReadingProgress | undefined;
  saveReadingProgress: (progress: ReadingProgress) => void;
  /** Re-read readingProgress from localStorage (picks up direct writes) */
  syncReadingProgress: () => void;
  getWorkBookmarks: (workId: string) => Bookmark[];
  addBookmark: (bookmark: Omit<Bookmark, "id" | "createdAt">) => void;
  updateBookmarkNote: (id: string, note: string) => void;
  removeBookmark: (id: string) => void;
}

const UserDataContext = createContext<UserData>({
  favorites: [],
  history: [],
  readWorks: [],
  readingProgress: [],
  bookmarks: [],
  theme: "dark",
  isFavorite: () => false,
  toggleFavorite: () => {},
  toggleTheme: () => {},
  addHistory: () => {},
  addReadWork: () => {},
  getWorkProgress: () => undefined,
  saveReadingProgress: () => {},
  syncReadingProgress: () => {},
  getWorkBookmarks: () => [],
  addBookmark: () => {},
  updateBookmarkNote: () => {},
  removeBookmark: () => {},
});

export function UserDataProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [readWorks, setReadWorks] = useState<string[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgress[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [theme, setThemeState] = useState<Theme>("dark");

  // Hydrate from localStorage after mount
  useEffect(() => {
    setFavorites(storage.getFavorites());
    setHistory(storage.getHistory());
    setReadWorks(storage.getReadWorks());
    setReadingProgress(storage.getReadingProgress());
    setBookmarks(storage.getBookmarks());
    setThemeState(storage.getTheme());
  }, []);

  const isFavorite = useCallback(
    (id: string) => favorites.includes(id),
    [favorites],
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      storage.setTheme(next);
      if (next === "light") {
        document.documentElement.classList.add("light");
      } else {
        document.documentElement.classList.remove("light");
      }
      return next;
    });
  }, []);

  // Apply theme class on mount (syncs with the inline script in layout)
  useEffect(() => {
    const t = storage.getTheme();
    if (t === "light") {
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
    }
  }, []);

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
  }, []);

  const updateBookmarkNoteCb = useCallback((id: string, note: string) => {
    const next = storage.updateBookmarkNote(id, note);
    setBookmarks(next);
  }, []);

  const removeBookmarkCb = useCallback((id: string) => {
    const next = storage.removeBookmark(id);
    setBookmarks(next);
  }, []);

  return (
    <UserDataContext value={{
      favorites,
      history,
      readWorks,
      readingProgress,
      bookmarks,
      theme,
      isFavorite,
      toggleFavorite,
      toggleTheme,
      addHistory,
      addReadWork,
      getWorkProgress,
      saveReadingProgress: saveReadingProgressCb,
      syncReadingProgress,
      getWorkBookmarks: getWorkBookmarksCb,
      addBookmark: addBookmarkCb,
      updateBookmarkNote: updateBookmarkNoteCb,
      removeBookmark: removeBookmarkCb,
    }}>
      {children}
    </UserDataContext>
  );
}

export function useUserData() {
  return useContext(UserDataContext);
}
