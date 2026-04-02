import type { Punchline, WorkMeta } from "@/types/content";
import type { HistoryEntry } from "@/lib/storage";
import { getAllPunchlines, getPunchline, getAllWorks } from "@/lib/data";

/**
 * ユーザーの閲覧履歴とお気に入りから、嗜好プロファイルを構築し
 * スコアリングでパーソナライズされたパンチラインを返す。
 *
 * スコアリング基準:
 * 1. emotion一致: ユーザーが好むemotionタグとの一致 (+3)
 * 2. impact_type一致: 好みのimpact_typeとの一致 (+2)
 * 3. 未読作品ボーナス: まだ読んでいない作品のパンチライン (+1)
 * 4. 同じ作者ボーナス: お気に入り作品の作者の別作品 (+2)
 * 5. 既読ペナルティ: 既に見たパンチラインを除外
 */
export function getPersonalizedRecommendations(
  favorites: string[],
  history: HistoryEntry[],
  readWorks: string[],
  count: number = 8,
): (Punchline & { work: WorkMeta })[] {
  // No user data → return empty (caller should fall back to default shelves)
  if (favorites.length === 0 && history.length === 0) {
    return [];
  }

  const all = getAllPunchlines();

  // Build user profile from favorites and recent history
  const seenIds = new Set(history.map((h) => h.punchlineId));
  const favoriteSet = new Set(favorites);

  // Analyze preferred emotions and impact types
  const emotionCounts = new Map<string, number>();
  const impactCounts = new Map<string, number>();
  const authorCounts = new Map<string, number>();

  const profileIds = [...favorites, ...history.slice(0, 30).map((h) => h.punchlineId)];
  for (const id of profileIds) {
    const pl = getPunchline(id);
    if (!pl) continue;

    const weight = favoriteSet.has(id) ? 3 : 1;
    emotionCounts.set(pl.emotion, (emotionCounts.get(pl.emotion) || 0) + weight);
    impactCounts.set(pl.impact_type, (impactCounts.get(pl.impact_type) || 0) + weight);
    authorCounts.set(pl.work.author, (authorCounts.get(pl.work.author) || 0) + weight);
  }

  // Score each punchline
  const scored = all
    .filter((pl) => !favoriteSet.has(pl.id)) // exclude already-favorited
    .map((pl) => {
      let score = 0;

      // Emotion affinity
      score += (emotionCounts.get(pl.emotion) || 0) * 3;

      // Impact type affinity
      score += (impactCounts.get(pl.impact_type) || 0) * 2;

      // Author affinity
      score += (authorCounts.get(pl.work.author) || 0) * 2;

      // Unseen bonus
      if (!seenIds.has(pl.id)) score += 1;

      // Unread work bonus
      if (!readWorks.includes(pl.work.work_id)) score += 1;

      // Small random jitter for variety
      score += Math.random() * 0.5;

      return { pl, score };
    })
    .sort((a, b) => b.score - a.score);

  // Deduplicate by work (max 2 per work for variety)
  const workCount = new Map<string, number>();
  const result: (Punchline & { work: WorkMeta })[] = [];
  for (const { pl } of scored) {
    const wc = workCount.get(pl.work.work_id) || 0;
    if (wc >= 2) continue;
    workCount.set(pl.work.work_id, wc + 1);
    result.push(pl);
    if (result.length >= count) break;
  }

  return result;
}

/**
 * 完成した作品に基づいて関連作品をスコアリングして返す（クライアントサイド用）。
 *
 * スコアリング基準:
 * - 同じ作者 → +5
 * - 近い時代（10年以内）→ +3
 * - 読書時間が近い（10分以内）→ +1
 * - 未読作品 → +2
 * - ランダムジッターで多様性確保
 */
export function getRelatedWorks(
  completedWorkId: string,
  otherWorks: WorkMeta[],
  readWorks: string[],
  count: number = 3,
): WorkMeta[] {
  const completedWork = otherWorks.find((w) => w.work_id === completedWorkId);
  // completedWork might not be in otherWorks (it's the current work), so look it up from allWorks
  const allWorks = getAllWorks();
  const baseWork = completedWork ?? allWorks.find((w) => w.work_id === completedWorkId);
  if (!baseWork) return otherWorks.slice(0, count);

  const readSet = new Set(readWorks);

  const scored = otherWorks.map((w) => {
    let score = 0;

    // Same author
    if (w.author === baseWork.author) score += 5;

    // Similar era (within 10 years)
    if (Math.abs(w.year - baseWork.year) <= 10) score += 3;

    // Similar reading time (within 10 minutes)
    if (Math.abs(w.reading_time_min - baseWork.reading_time_min) <= 10) score += 1;

    // Not yet read
    if (!readSet.has(w.work_id)) score += 2;

    // Random jitter for variety
    score += Math.random() * 1.5;

    return { work: w, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((s) => s.work);
}

/**
 * 書きだしのひとふみをユーザー履歴ベースでレコメンドする。
 * 未読作品を優先し、お気に入りの著者・ジャンルに近いものを上位に。
 * 履歴がない場合はランダムシャッフルで返す。
 */
export function getRecommendedOpenings(
  openings: (Punchline & { work: WorkMeta })[],
  favorites: string[],
  history: HistoryEntry[],
  readWorks: string[],
  count: number = 8,
): (Punchline & { work: WorkMeta })[] {
  if (favorites.length === 0 && history.length === 0) {
    return openings; // caller will shuffle
  }

  const readSet = new Set(readWorks);
  const authorCounts = new Map<string, number>();
  const genreCounts = new Map<string, number>();
  const favoriteSet = new Set(favorites);

  const profileIds = [...favorites, ...history.slice(0, 30).map((h) => h.punchlineId)];
  for (const id of profileIds) {
    const pl = getPunchline(id);
    if (!pl) continue;
    const weight = favoriteSet.has(id) ? 3 : 1;
    authorCounts.set(pl.work.author, (authorCounts.get(pl.work.author) || 0) + weight);
    if (pl.work.genre) {
      genreCounts.set(pl.work.genre, (genreCounts.get(pl.work.genre) || 0) + weight);
    }
  }

  const scored = openings.map((op) => {
    let score = 0;
    if (!readSet.has(op.work.work_id)) score += 3;
    score += (authorCounts.get(op.work.author) || 0) * 2;
    score += (genreCounts.get(op.work.genre) || 0);
    score += Math.random() * 1.5;
    return { op, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((s) => s.op);
}

/**
 * 今日のひとふみをユーザー履歴ベースでレコメンドする。
 * 既存のgetPersonalizedRecommendationsと似ているが、
 * 各作品から最大1つに制限して多様性を確保。
 */
export function getRecommendedToday(
  allPunchlines: (Punchline & { work: WorkMeta })[],
  favorites: string[],
  history: HistoryEntry[],
  readWorks: string[],
  count: number = 8,
): (Punchline & { work: WorkMeta })[] {
  if (favorites.length === 0 && history.length === 0) {
    return []; // caller will fall back to shuffled display
  }

  const seenIds = new Set(history.map((h) => h.punchlineId));
  const favoriteSet = new Set(favorites);

  const emotionCounts = new Map<string, number>();
  const impactCounts = new Map<string, number>();
  const authorCounts = new Map<string, number>();

  const profileIds = [...favorites, ...history.slice(0, 30).map((h) => h.punchlineId)];
  for (const id of profileIds) {
    const pl = getPunchline(id);
    if (!pl) continue;
    const weight = favoriteSet.has(id) ? 3 : 1;
    emotionCounts.set(pl.emotion, (emotionCounts.get(pl.emotion) || 0) + weight);
    impactCounts.set(pl.impact_type, (impactCounts.get(pl.impact_type) || 0) + weight);
    authorCounts.set(pl.work.author, (authorCounts.get(pl.work.author) || 0) + weight);
  }

  const scored = allPunchlines
    .filter((pl) => !favoriteSet.has(pl.id) && !seenIds.has(pl.id))
    .map((pl) => {
      let score = 0;
      score += (emotionCounts.get(pl.emotion) || 0) * 3;
      score += (impactCounts.get(pl.impact_type) || 0) * 2;
      score += (authorCounts.get(pl.work.author) || 0) * 2;
      if (!readWorks.includes(pl.work.work_id)) score += 1;
      score += Math.random() * 1.0;
      return { pl, score };
    })
    .sort((a, b) => b.score - a.score);

  // 各作品から最大1つ（多様性確保）
  const seen = new Set<string>();
  const result: (Punchline & { work: WorkMeta })[] = [];
  for (const { pl } of scored) {
    if (seen.has(pl.work.work_id)) continue;
    seen.add(pl.work.work_id);
    result.push(pl);
    if (result.length >= count) break;
  }
  return result;
}

/**
 * 読書中の作品を「続きを読む」として返す
 */
export function getContinueReading(
  readingProgress: { workId: string; page: number; totalPages: number; direction: string; scrollRatio?: number }[],
): WorkMeta[] {
  const allWorks = getAllWorks();
  return readingProgress
    .filter((p) => {
      const ratio = p.scrollRatio ?? 0;
      // 1%未満（未読・ほぼ未読）と95%以上（読了済み）を除外
      if (ratio < 0.01) return false;
      if (ratio >= 0.95) return false;
      return true;
    })
    .map((p) => allWorks.find((w) => w.work_id === p.workId))
    .filter(Boolean) as WorkMeta[];
}
