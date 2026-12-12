"use client";

import { useCallback, useRef } from "react";
import { excerptOf, snapToRuby, visibleMap, type MarkRange } from "@/lib/highlight";
import { clearPick, pointAt, sentenceAt, showPick, type PickPoint } from "@/lib/text-pick";

export interface PickedRange {
  sectionIndex: number;
  startLine: number;
  start: number;
  endLine: number;
  end: number;
  excerpt: string;
}

interface Options {
  /** 章の本文（いま表示している方）の行 */
  getLines: (si: number) => string[] | undefined;
  /** 行を描いたときの印（見えている字の数え方をそろえるため） */
  getRanges: (si: number, li: number) => MarkRange[] | undefined;
  onPick: (picked: PickedRange) => void;
}

/** これより動いたら「なぞった」、動かなければ「タップ」 */
const TAP_SLOP = 10;

/**
 * 付箋を貼る範囲を選ぶ。文をタップするとその一文、なぞるとなぞった字だけ。
 * 選んでいるあいだは付箋と同じ色で見せ、指を離したら onPick を呼ぶ。
 */
export function useBookmarkPicker({ getLines, getRanges, onPick }: Options) {
  const stateRef = useRef<{ anchor: PickPoint; current: PickPoint; x0: number; y0: number; moved: boolean } | null>(null);

  const start = useCallback((x: number, y: number) => {
    const p = pointAt(x, y);
    stateRef.current = p ? { anchor: p, current: p, x0: x, y0: y, moved: false } : null;
    if (p) showPick(p, p);
  }, []);

  const move = useCallback((x: number, y: number) => {
    const s = stateRef.current;
    if (!s) return;
    if (!s.moved && Math.hypot(x - s.x0, y - s.y0) > TAP_SLOP) s.moved = true;
    if (!s.moved) return;
    const p = pointAt(x, y);
    if (p && p.si === s.anchor.si) {
      s.current = p;
      showPick(s.anchor, p);
    }
  }, []);

  const cancel = useCallback(() => {
    stateRef.current = null;
    clearPick();
  }, []);

  const end = useCallback(() => {
    const s = stateRef.current;
    stateRef.current = null;
    clearPick();
    if (!s) return;
    const si = s.anchor.si;
    const lines = getLines(si);
    if (!lines) return;
    const mapOf = (li: number) => visibleMap(lines[li] ?? "", getRanges(si, li));

    let startLine: number;
    let endLine: number;
    let start: number;
    let end: number;
    if (!s.moved) {
      // タップ: その字を含む一文
      const li = s.anchor.li;
      const map = mapOf(li);
      if (!map.length) return;
      const t = map.map((i) => lines[li][i]).join("");
      const [a, b] = sentenceAt(t, Math.min(s.anchor.v, t.length - 1));
      startLine = endLine = li;
      start = map[a];
      end = map[b - 1] + 1;
    } else {
      // なぞった: なぞった字だけ（行をまたいでもよい）
      const [from, to] =
        s.anchor.li < s.current.li || (s.anchor.li === s.current.li && s.anchor.v <= s.current.v)
          ? [s.anchor, s.current]
          : [s.current, s.anchor];
      const mapA = mapOf(from.li);
      const mapB = mapOf(to.li);
      if (!mapA.length || !mapB.length) return;
      startLine = from.li;
      endLine = to.li;
      start = mapA[Math.min(from.v, mapA.length - 1)];
      end = mapB[Math.min(to.v, mapB.length - 1)] + 1;
    }

    // 漢字と読みを離さない・端の空白は含めない
    if (startLine === endLine) {
      ({ start, end } = snapToRuby(lines[startLine], start, end));
    } else {
      start = snapToRuby(lines[startLine], start, start).start;
      end = snapToRuby(lines[endLine], end, end).end;
    }
    while (start < lines[startLine].length && /[\s　]/.test(lines[startLine][start])) start++;
    while (end > 0 && /[\s　]/.test(lines[endLine][end - 1])) end--;
    if (startLine === endLine && start >= end) return;

    const range = { text: "readable" as const, startLine, start, endLine, end };
    const excerpt = excerptOf(lines, range);
    if (!excerpt) return;
    onPick({ sectionIndex: si, startLine, start, endLine, end, excerpt });
  }, [getLines, getRanges, onPick]);

  return { start, move, end, cancel };
}
