import type { Punchline, WorkMeta } from "@/types/content";
import type { HistoryEntry } from "@/lib/storage";

/**
 * 時間帯に応じたスコア調整を返す。
 * 朝（5-11時）: 短い作品・軽い感情を優先
 * 昼（11-17時）: ニュートラル
 * 夜（17-23時）: 長い作品・深い感情を優先
 * 深夜（23-5時）: 短い作品を優先
 */
function getTimeBonus(work: WorkMeta, emotion: string): number {
  const hour = new Date().getHours();
  let bonus = 0;

  // 短い作品ボーナス（朝・深夜）
  const isShort = work.reading_time_min <= 5;
  const isMedium = work.reading_time_min > 5 && work.reading_time_min <= 15;
  const isLong = work.reading_time_min > 15;

  if (hour >= 5 && hour < 11) {
    // 朝: 短い作品、軽めの感情
    if (isShort) bonus += 2;
    if (isMedium) bonus += 1;
  } else if (hour >= 17 && hour < 23) {
    // 夜: 長い作品、深い感情
    if (isLong) bonus += 2;
    if (isMedium) bonus += 1;
  } else if (hour >= 23 || hour < 5) {
    // 深夜: 短い作品
    if (isShort) bonus += 2;
    if (isLong) bonus -= 1;
  }
  // 昼間はボーナスなし

  return bonus;
}

/**
 * 今日のひとふみをユーザー履歴ベースでレコメンドする。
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

  // Build profile from allPunchlines lookup
  const plMap = new Map(allPunchlines.map((p) => [p.id, p]));
  const profileIds = [...favorites, ...history.slice(0, 30).map((h) => h.punchlineId)];
  for (const id of profileIds) {
    const pl = plMap.get(id);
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
      score += getTimeBonus(pl.work, pl.emotion);
      return { pl, score };
    })
    .sort((a, b) => b.score - a.score);

  // 各作品・各著者から最大1つ（多様性確保）
  const seenWork = new Set<string>();
  const seenAuthor = new Set<string>();
  const result: (Punchline & { work: WorkMeta })[] = [];
  for (const { pl } of scored) {
    if (seenWork.has(pl.work.work_id)) continue;
    if (seenAuthor.has(pl.work.author)) continue;
    seenWork.add(pl.work.work_id);
    seenAuthor.add(pl.work.author);
    result.push(pl);
    if (result.length >= count) break;
  }
  return result;
}

/**
 * 書きだしのひとふみをユーザー履歴ベースでレコメンドする。
 */
export function getRecommendedOpenings(
  openings: (Punchline & { work: WorkMeta })[],
  allPunchlines: (Punchline & { work: WorkMeta })[],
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

  const plMap = new Map(allPunchlines.map((p) => [p.id, p]));
  const profileIds = [...favorites, ...history.slice(0, 30).map((h) => h.punchlineId)];
  for (const id of profileIds) {
    const pl = plMap.get(id);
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
    score += getTimeBonus(op.work, op.emotion);
    return { op, score };
  });

  scored.sort((a, b) => b.score - a.score);
  // 著者が重複しないように選択（多様性確保）
  const seenAuthor = new Set<string>();
  const result: (Punchline & { work: WorkMeta })[] = [];
  for (const { op } of scored) {
    if (seenAuthor.has(op.work.author)) continue;
    seenAuthor.add(op.work.author);
    result.push(op);
    if (result.length >= count) break;
  }
  return result;
}

/**
 * 読書中の作品を「続きを読む」として返す
 */
export function getContinueReading(
  readingProgress: { workId: string; page: number; totalPages: number; direction: string; scrollRatio?: number }[],
  allWorks: WorkMeta[],
): WorkMeta[] {
  return readingProgress
    .filter((p) => {
      const ratio = p.scrollRatio ?? 0;
      if (ratio < 0.01) return false;
      if (ratio >= 0.95) return false;
      return true;
    })
    .map((p) => allWorks.find((w) => w.work_id === p.workId))
    .filter(Boolean) as WorkMeta[];
}

/**
 * 完成した作品に基づいて関連作品をスコアリングして返す
 */
export function getRelatedWorks(
  completedWorkId: string,
  otherWorks: WorkMeta[],
  allWorks: WorkMeta[],
  readWorks: string[],
  count: number = 3,
): WorkMeta[] {
  const completedWork = otherWorks.find((w) => w.work_id === completedWorkId);
  const baseWork = completedWork ?? allWorks.find((w) => w.work_id === completedWorkId);
  if (!baseWork) return otherWorks.slice(0, count);

  const readSet = new Set(readWorks);

  const scored = otherWorks.map((w) => {
    let score = 0;
    if (w.author === baseWork.author) score += 5;
    if (Math.abs(w.year - baseWork.year) <= 10) score += 3;
    if (Math.abs(w.reading_time_min - baseWork.reading_time_min) <= 10) score += 1;
    if (!readSet.has(w.work_id)) score += 2;
    score += Math.random() * 1.5;
    return { work: w, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((s) => s.work);
}
