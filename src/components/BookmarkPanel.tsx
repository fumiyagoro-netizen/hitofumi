"use client";

import { useState, useCallback } from "react";
import type { Bookmark } from "@/lib/storage";
import BottomSheet from "@/components/BottomSheet";

interface Props {
  bookmarks: Bookmark[];
  /** いまの本文の中に置けている付箋 */
  placedIds: Set<string>;
  workTitle: string;
  onUpdateNote: (id: string, note: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
  onJumpTo?: (bookmarkId: string) => void;
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "たった今";
  if (mins < 60) return `${mins}分前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}時間前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}日前`;
  return `${Math.floor(days / 30)}ヶ月前`;
}

export default function BookmarkPanel({ bookmarks, placedIds, workTitle, onUpdateNote, onRemove, onClose, onJumpTo }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const startEdit = useCallback((bm: Bookmark) => {
    setEditingId(bm.id);
    setEditText(bm.note);
  }, []);

  const saveEdit = useCallback(() => {
    if (editingId) {
      onUpdateNote(editingId, editText);
      setEditingId(null);
      setEditText("");
    }
  }, [editingId, editText, onUpdateNote]);

  return (
    <BottomSheet
      title="付箋"
      sub={
        <>
          <span className="font-mincho">『{workTitle}』</span>
          <span className="num ml-1">{bookmarks.length}</span>件
        </>
      }
      onClose={onClose}
    >
      {bookmarks.length === 0 ? (
        <div className="py-10">
          <p className="text-[15px] font-bold">付箋はまだありません</p>
          <p className="mt-2 text-[14px] leading-[1.8] text-mute">
            右下の付箋のボタンを押してから本文の文字をタップすると、そこに付箋を貼ってメモを残せます。
          </p>
        </div>
      ) : (
        <ul>
          {bookmarks.map((bm) => (
            <li key={bm.id} className="border-t border-line py-4">
              <button
                type="button"
                onClick={() => onJumpTo?.(bm.id)}
                disabled={!onJumpTo || !placedIds.has(bm.id)}
                className="block w-full text-left"
              >
                <p className="font-mincho text-[15px] font-medium leading-[1.9]">
                  <span className="bm-highlight">「{bm.excerpt}」</span>
                </p>
              </button>

              {editingId === bm.id ? (
                <div className="mt-3">
                  <textarea
                    autoFocus
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    placeholder="メモ"
                    aria-label="メモ"
                    className="min-h-[76px] w-full resize-none rounded-2xl border-none bg-surface px-3.5 py-3 text-[16px] leading-[1.7] text-ink outline-none placeholder:text-mute focus:shadow-[inset_0_0_0_1.5px_var(--ink)]"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setEditingId(null)} className="btn btn-quiet btn-sm">
                      やめる
                    </button>
                    <button type="button" onClick={saveEdit} className="btn btn-solid btn-sm">
                      保存
                    </button>
                  </div>
                </div>
              ) : bm.note ? (
                <p className="mt-2 whitespace-pre-wrap text-[14px] leading-[1.7]">{bm.note}</p>
              ) : null}

              {!placedIds.has(bm.id) && (
                <p className="mt-2 text-[12px] leading-[1.7] text-mute">
                  いまの本文では、この文の場所が見つかりません。付箋とメモは残っています。
                </p>
              )}

              <div className="mt-3 flex items-center gap-1">
                <span className="mr-auto text-[12px] text-mute">{timeAgo(bm.createdAt)}</span>
                {onJumpTo && placedIds.has(bm.id) && (
                  <button type="button" onClick={() => onJumpTo(bm.id)} className="btn btn-quiet btn-sm !min-h-[32px] !px-3 !text-[12px]">
                    その場所へ
                  </button>
                )}
                {editingId !== bm.id && (
                  <button type="button" onClick={() => startEdit(bm)} className="btn btn-quiet btn-sm !min-h-[32px] !px-3 !text-[12px]">
                    {bm.note ? "メモを直す" : "メモを書く"}
                  </button>
                )}
                <button type="button" onClick={() => onRemove(bm.id)} className="btn btn-quiet btn-sm !min-h-[32px] !px-3 !text-[12px]">
                  はがす
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  );
}
