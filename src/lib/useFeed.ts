"use client";

import { useCallback, useEffect, useState } from "react";
import type { FeedItem } from "@/types/content";
import { loadFeed, loadKeptFeed, readyFeed } from "@/lib/feed";

/**
 * 全部の一文（/data/feed.json）を、要るときにだけ読み込む。
 * enabled が true になるまでは読まない（お気に入りが0件の人などに、大きなデータを読ませない）。
 * keptFirst: 端末の控えと通信を同時に始め、先に来たほうを使う（あとから来たほうには入れ替えない）。
 */
export function useFeed(enabled: boolean, keptFirst = false): { feed: FeedItem[] | null; failed: boolean; retry: () => void } {
  const [feed, setFeed] = useState<FeedItem[] | null>(() => (enabled ? readyFeed() : null));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const show = (items: FeedItem[]) => alive && setFeed((now) => (keptFirst && now ? now : items));
    if (keptFirst && !readyFeed()) loadKeptFeed().then(show, () => {});
    loadFeed().then(show, () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [enabled, keptFirst, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return { feed, failed, retry };
}
