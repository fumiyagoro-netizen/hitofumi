"use client";

import { useLayoutEffect, useRef } from "react";
import BottomSheet from "@/components/BottomSheet";

/** 題が「一」「二」のように番号だけの章（番号を二重に出さない） */
export const isNumberTitle = (title: string) => /^[一二三四五六七八九十百]+$/.test(title);

interface Props {
  titles: string[];
  /** いま読んでいる章 */
  current: number;
  workTitle: string;
  onClose: () => void;
  onJumpTo: (sectionIndex: number) => void;
}

/** 読書中に開く目次。押すとその章の頭へ飛ぶ */
export default function TocPanel({ titles, current, workTitle, onClose, onJumpTo }: Props) {
  const listRef = useRef<HTMLOListElement>(null);

  // 章の多い作品でも、いまの章が見えるところから開く
  useLayoutEffect(() => {
    const list = listRef.current;
    const box = list?.parentElement;
    const row = list?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !row) return;
    const b = box.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    box.scrollTop += r.top - b.top - (b.height - r.height) / 2;
  }, []);

  return (
    <BottomSheet
      title="目次"
      sub={
        <>
          <span className="font-mincho">『{workTitle}』</span>
          <span className="num ml-1">{titles.length}</span>章
        </>
      }
      onClose={onClose}
    >
      <ol ref={listRef}>
        {titles.map((title, i) => (
          <li key={i} className="border-t border-line">
            <button
              type="button"
              onClick={() => onJumpTo(i)}
              aria-current={i === current ? "location" : undefined}
              className="press flex w-full items-baseline gap-3 py-3.5 text-left"
            >
              {!isNumberTitle(title) && <span className="num w-6 shrink-0 text-[13px] text-mute">{i + 1}</span>}
              <span className={`min-w-0 flex-1 font-mincho text-[16px] leading-[1.6] ${i === current ? "font-bold" : ""}`}>{title}</span>
              {i === current && <span className="shrink-0 text-[12px] font-bold text-mute">いまここ</span>}
            </button>
          </li>
        ))}
      </ol>
    </BottomSheet>
  );
}
