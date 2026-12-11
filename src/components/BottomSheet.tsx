"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";

interface Props {
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/** 下から出る小窓（デスクトップでは中央）。中身だけがスクロールする */
export default function BottomSheet({ title, sub, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="animate-fade-in fixed inset-0 z-[100] flex items-end justify-center bg-black/40 lg:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-sheet-up flex max-h-[82dvh] w-full max-w-[480px] flex-col rounded-t-[28px] bg-ground text-ink lg:max-h-[80dvh] lg:rounded-[28px]"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="shrink-0 px-5 pt-3">
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-line lg:hidden" aria-hidden />
          <div className="flex items-start justify-between gap-4 pb-3 lg:pt-3">
            <div className="min-w-0">
              <h2 className="text-[17px] font-black">{title}</h2>
              {sub && <p className="mt-1 truncate text-[12px] text-mute">{sub}</p>}
            </div>
            <button type="button" onClick={onClose} className="icon-btn -mr-2 -mt-1 shrink-0" aria-label="閉じる">
              <Icon name="close" size={20} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
