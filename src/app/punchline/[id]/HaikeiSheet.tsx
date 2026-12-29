"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import type { FeedItem, Haikei } from "@/types/content";
import Icon from "@/components/Icon";
import Phrases from "@/components/Phrases";
import SentenceItem from "@/components/SentenceItem";
import { hasHaikei } from "@/lib/feed";
import { readingTimeText } from "@/lib/format";
import { sourceName, sourceShortName } from "@/lib/genbun";

interface Props {
  id: string;
  open: boolean;
  item: FeedItem;
  /** まだ読み込んでいないときは null、読み込めなかったときは "error" */
  haikei: Haikei | null | "error";
  siblings: FeedItem["punchline"][];
  onRetry: () => void;
  onClose: () => void;
}

/** 下へこれだけ引いたら閉じる（px） */
const DRAG_TO_CLOSE = 80;

/**
 * 一文の意味と背景。一文を見ている場所から動かずに、その場で開く（スマホは下から、広い画面では右から）。
 * 開いたページの一文のぶんは、閉じているあいだもページの中に入っている。
 */
export default function HaikeiSheet({ id, open, item, haikei, siblings, onRetry, onClose }: Props) {
  const { punchline: pl, work } = item;
  const title = hasHaikei(pl.id) ? "一文の意味と背景" : `書きだしの意味と${sourceShortName(work.work_id)}`;
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dragFrom = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    bodyRef.current?.scrollTo(0, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panelRef.current) return;
      // Tab は板の中だけで回す（外へ出ると、後ろの一文がめくれてしまう）
      const els = panelRef.current.querySelectorAll<HTMLElement>("a[href], button");
      const first = els[0];
      const last = els[els.length - 1];
      const now = document.activeElement;
      if (!panelRef.current.contains(now) || (e.shiftKey ? now === first : now === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      back?.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  const drag = (y: number | null) => {
    const panel = panelRef.current;
    if (!panel) return;
    panel.style.animation = "none";
    panel.style.transform = y ? `translateY(${y}px)` : "";
  };

  return (
    <div id={id} hidden={!open}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-fade-in fixed inset-0 z-[100] flex items-end bg-black/40 lg:items-stretch lg:justify-end"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          className="haikei-panel flex max-h-[82dvh] w-full flex-col rounded-t-[28px] border-t border-line bg-ground text-ink lg:max-h-none lg:w-[min(560px,46vw)] lg:rounded-none lg:border-l lg:border-t-0"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          {/* 指で下へ引いても閉じる */}
          <div
            className="shrink-0 touch-none px-5 pt-3 lg:touch-auto lg:px-10 lg:pt-4"
            onTouchStart={(e) => {
              dragFrom.current = e.touches[0].clientY;
            }}
            onTouchMove={(e) => {
              if (dragFrom.current != null) drag(Math.max(0, e.touches[0].clientY - dragFrom.current));
            }}
            onTouchEnd={(e) => {
              const moved = dragFrom.current == null ? 0 : e.changedTouches[0].clientY - dragFrom.current;
              dragFrom.current = null;
              if (moved > 0) drag(null);
              if (moved > DRAG_TO_CLOSE) onClose();
            }}
          >
            <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-line lg:hidden" aria-hidden />
            <div className="flex items-center justify-between gap-4 pb-2">
              <h2 className="text-[15px] font-black">{title}</h2>
              <button ref={closeRef} type="button" onClick={onClose} className="icon-btn -mr-2 shrink-0" aria-label="閉じる">
                <Icon name="close" size={20} />
              </button>
            </div>
          </div>

          <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 lg:px-10 lg:pb-12">
            {/* 板が後ろの一文に重なるので、板の中にも一文を出す */}
            <p className="sentence mb-5 mt-1 text-[17px] font-bold leading-[1.7] lg:mb-7 lg:mt-5 lg:text-[20px]">
              <Phrases text={pl.text} />
            </p>
            {haikei === "error" ? (
              <div className="py-6">
                <p className="text-[15px] leading-[1.9]">読み込めませんでした。電波のよい所で、もう一度お試しください。</p>
                <button type="button" onClick={onRetry} className="btn btn-quiet btn-sm mt-5">
                  もう一度読み込む
                </button>
              </div>
            ) : haikei && !hasHaikei(pl.id) ? (
              <>
                {haikei.explanation && (
                  <p className="max-w-[38em] text-[16px] leading-[2] lg:text-[17px] lg:leading-[2.05]">{haikei.explanation}</p>
                )}
                {haikei.original === pl.text ? (
                  <p className="mt-5 text-[14px] text-mute">{sourceName(work.work_id)}も、この文のままです。</p>
                ) : haikei.original ? (
                  <section className="mt-7 border-t border-line pt-5">
                    <h3 className="text-[13px] font-bold text-mute">{sourceName(work.work_id)}</h3>
                    <p className="sentence mt-2 max-w-[32em] text-[17px] leading-[2] lg:text-[19px]">{haikei.original}</p>
                  </section>
                ) : null}
                <section className="mt-7 border-t border-line pt-5">
                  <h3 className="text-[13px] font-bold text-mute">どんな作品か</h3>
                  <p className="mt-2 max-w-[38em] text-[16px] leading-[2] lg:text-[17px]">{haikei.about}</p>
                </section>
              </>
            ) : haikei ? (
              <>
                {haikei.original && (
                  <p className="-mt-2 mb-6 max-w-[38em] text-[14px] leading-[1.9] text-mute lg:-mt-4 lg:mb-8 lg:text-[15px]">
                    <span className="mr-2 text-[12px]">{sourceName(work.work_id)}</span>
                    <span className="whitespace-pre-line font-mincho">{haikei.original}</span>
                  </p>
                )}
                <p className="max-w-[38em] text-[16px] leading-[2] lg:text-[17px] lg:leading-[2.05]">{haikei.explanation}</p>
                {haikei.hook && (
                  <p className="sentence mt-7 max-w-[30em] border-t border-ink pt-5 text-[18px] font-bold leading-[1.75] lg:mt-10 lg:text-[21px]">
                    {haikei.hook}
                  </p>
                )}
              </>
            ) : (
              <p className="min-h-[260px] py-6 text-[14px] text-mute" role="status">
                読み込んでいます
              </p>
            )}

            <div className="mt-8 grid grid-cols-2 gap-2.5 lg:mt-10">
              <Link href={`/work/${work.work_id}/read`} className="btn btn-solid !px-4">
                本文を読む
                <span className="num font-medium opacity-60">{readingTimeText(work.reading_time_min)}</span>
              </Link>
              <Link href={`/work/${work.work_id}`} className="btn btn-line !px-4">
                あらすじ
              </Link>
            </div>

            {siblings.length > 0 && (
              <section className="mt-12 lg:mt-16">
                <h3 className="mb-2 text-[14px] font-black">
                  <span className="font-mincho">『{work.title}』</span>のほかの一文
                </h3>
                {siblings.map((sib) => (
                  <SentenceItem key={sib.id} punchline={sib} size="sm" />
                ))}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
