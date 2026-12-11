"use client";

import type { Punchline } from "@/types/content";
import BottomSheet from "@/components/BottomSheet";

interface Props {
  punchlines: Punchline[];
  workTitle: string;
  onClose: () => void;
  onJumpTo?: (punchlineId: string, sectionIndex: number) => void;
}

const positionLabel: Record<string, string> = {
  冒頭: "冒頭",
  序盤: "序盤",
  中盤: "中盤",
  後半: "後半",
  終盤: "終盤",
  ラスト: "ラスト",
  ラスト直前: "終盤",
  ラスト手前: "終盤",
};

/** 読書中に開く「この作品の一文」。押すとその一文がある章へ飛ぶ */
export default function PunchlinePanel({ punchlines, workTitle, onClose, onJumpTo }: Props) {
  return (
    <BottomSheet
      title="この作品の一文"
      sub={
        <>
          <span className="font-mincho">『{workTitle}』</span>
          <span className="num ml-1">{punchlines.length}</span>件
        </>
      }
      onClose={onClose}
    >
      <ul>
        {punchlines.map((pl, i) => (
          <li key={pl.id} className="border-t border-line">
            <button
              type="button"
              onClick={() => onJumpTo?.(pl.id, i)}
              disabled={!onJumpTo}
              className="sentence-link block w-full py-4 text-left"
            >
              <p className="sentence text-[16px] font-bold leading-[1.8]">
                <span className="sentence-text">{pl.text.length > 80 ? pl.text.slice(0, 80) + "…" : pl.text}</span>
              </p>
              <p className="mt-2 flex items-center justify-between text-[12px] text-mute">
                <span>{positionLabel[pl.position] || pl.position}</span>
                {onJumpTo && <span>その場所へ</span>}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
