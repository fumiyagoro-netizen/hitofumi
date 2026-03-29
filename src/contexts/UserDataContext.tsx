"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import * as storage from "@/lib/storage";
import type { HistoryEntry } from "@/lib/storage";

interface UserData {
  favorites: string[];
  history: HistoryEntry[];
  readWorks: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  addHistory: (punchlineId: string, workId: string) => void;
  addReadWork: (workId: string) => void;
}

const UserDataContext = createContext<UserData>({
  favorites: [],
  history: [],
  readWorks: [],
  isFavorite: () => false,
  toggleFavorite: () => {},
  addHistory: () => {},
  addReadWork: () => {},
});

export function UserDataProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [readWorks, setReadWorks] = useState<string[]>([]);

  // Hydrate from localStorage after mount
  useEffect(() => {
    setFavorites(storage.getFavorites());
    setHistory(storage.getHistory());
    setReadWorks(storage.getReadWorks());
  }, []);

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

  return (
    <UserDataContext value={{
      favorites,
      history,
      readWorks,
      isFavorite,
      toggleFavorite,
      addHistory,
      addReadWork,
    }}>
      {children}
    </UserDataContext>
  );
}

export function useUserData() {
  return useContext(UserDataContext);
}
