import React from "react";
import type { Bookmark } from "@/lib/storage";
import { renderWithRuby } from "@/lib/ruby";

/**
 * テキスト行を付箋のハイライト付きでレンダリング。
 * ブックマークの excerpt にマッチする部分を黄色いハイライトで囲む。
 */
export function renderLineWithHighlights(
  line: string,
  bookmarks: Bookmark[],
  sectionIndex: number,
): React.ReactNode[] {
  if (bookmarks.length === 0) {
    return renderWithRuby(line);
  }

  // Collect all bookmark matches in this line
  const matches: { start: number; end: number; bookmarkId: string }[] = [];

  for (const bm of bookmarks) {
    if (bm.sectionIndex !== sectionIndex) continue;
    // Remove ruby reading annotations for matching
    const cleanExcerpt = bm.excerpt.replace(/（[ぁ-んァ-ヶー、・]+）/g, "");
    const cleanLine = line.replace(/（[ぁ-んァ-ヶー、・]+）/g, "");

    const idx = cleanLine.indexOf(cleanExcerpt);
    if (idx === -1) continue;

    // Map back to original string positions
    let origStart = 0;
    let cleanPos = 0;
    for (let i = 0; i < line.length && cleanPos < idx; i++) {
      const rubyMatch = line.slice(i).match(/^（[ぁ-んァ-ヶー、・]+）/);
      if (rubyMatch) {
        i += rubyMatch[0].length - 1;
        continue;
      }
      cleanPos++;
      origStart = i + 1;
    }

    let origEnd = origStart;
    let cleanEndPos = 0;
    for (let i = origStart; i < line.length && cleanEndPos < cleanExcerpt.length; i++) {
      const rubyMatch = line.slice(i).match(/^（[ぁ-んァ-ヶー、・]+）/);
      if (rubyMatch) {
        i += rubyMatch[0].length - 1;
        origEnd = i + 1;
        continue;
      }
      cleanEndPos++;
      origEnd = i + 1;
    }

    matches.push({ start: origStart, end: origEnd, bookmarkId: bm.id });
  }

  if (matches.length === 0) {
    return renderWithRuby(line);
  }

  // Sort by position and remove overlaps
  matches.sort((a, b) => a.start - b.start);
  const merged: typeof matches = [];
  for (const m of matches) {
    const last = merged[merged.length - 1];
    if (last && m.start < last.end) continue; // skip overlapping
    merged.push(m);
  }

  // Build result with highlights
  const result: React.ReactNode[] = [];
  let pos = 0;

  for (const m of merged) {
    // Text before highlight
    if (m.start > pos) {
      result.push(...renderWithRuby(line.slice(pos, m.start)));
    }

    // Highlighted span
    const highlightedText = line.slice(m.start, m.end);
    result.push(
      <span
        key={`hl-${m.bookmarkId}`}
        id={`bookmark-${m.bookmarkId}`}
        style={{
          background: "rgba(253,203,110,0.18)",
          borderBottom: "2px solid rgba(253,203,110,0.5)",
          borderRadius: 2,
          padding: "1px 0",
          position: "relative",
        }}
      >
        {renderWithRuby(highlightedText)}
        <span
          style={{
            position: "absolute",
            top: -2,
            left: -2,
            width: 8,
            height: 8,
            pointerEvents: "none",
          }}
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="#FDCB6E" stroke="none">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </span>
      </span>
    );

    pos = m.end;
  }

  // Remaining text
  if (pos < line.length) {
    result.push(...renderWithRuby(line.slice(pos)));
  }

  return result;
}
