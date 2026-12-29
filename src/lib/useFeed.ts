"use client";

import { useCallback, useEffect, useState } from "react";
import type { FeedItem } from "@/types/content";
import { loadFeed, readyFeed } from "@/lib/feed";

/**
 * 全部の一文（/data/feed.json）を、要るときにだけ読み込む。
 * enabled が true になるまでは読まない（お気に入りが0件の人などに、大きなデータを読ませない）。
 */
export function useFeed(enabled: boolean): { feed: FeedItem[] | null; failed: boolean; retry: () => void } {
  const [feed, setFeed] = useState<FeedItem[] | null>(() => (enabled ? readyFeed() : null));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadFeed().then(
      (items) => alive && setFeed(items),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return { feed, failed, retry };
}
