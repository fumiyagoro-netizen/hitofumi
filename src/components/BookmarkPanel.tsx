"use client";

import { useState, useCallback } from "react";
import type { Bookmark } from "@/lib/storage";

interface Props {
  bookmarks: Bookmark[];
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

export default function BookmarkPanel({ bookmarks, workTitle, onUpdateNote, onRemove, onClose, onJumpTo }: Props) {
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
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        background: "rgba(0,0,0,0.6)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        animation: "fadeIn 0.2s ease",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          maxHeight: "80dvh",
          background: "#1a1a1f",
          borderRadius: "20px 20px 0 0",
          padding: "24px 20px 40px",
          animation: "slideUp 0.3s ease",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Handle bar */}
        <div
          style={{
            width: 36,
            height: 4,
            borderRadius: 2,
            background: "rgba(255,255,255,0.2)",
            margin: "0 auto 16px",
            flexShrink: 0,
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between" style={{ marginBottom: 16, flexShrink: 0 }}>
          <div>
            <div className="font-gothic text-[15px] font-bold text-white/80">
              付箋
            </div>
            <div className="font-gothic text-[11px] text-white/25" style={{ marginTop: 2 }}>
              『{workTitle}』— {bookmarks.length}件
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex items-center justify-center rounded-lg border-none cursor-pointer"
            style={{ width: 36, height: 36, background: "rgba(255,255,255,0.05)" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Bookmark list */}
        <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
          {bookmarks.length === 0 ? (
            <div className="flex flex-col items-center" style={{ padding: "40px 20px" }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 12 }}>
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              <div className="font-gothic text-[13px] text-white/20 text-center">
                テキストを選択して「付箋を貼る」で
                <br />メモを残せます
              </div>
            </div>
          ) : (
            <div className="flex flex-col" style={{ gap: 10 }}>
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="rounded-xl"
                  style={{
                    padding: "14px 16px",
                    background: "rgba(253,203,110,0.04)",
                    border: "1px solid rgba(253,203,110,0.1)",
                  }}
                >
                  {/* Excerpt — tap to jump */}
                  <div
                    className="font-mincho text-[13px] text-white/60 leading-[1.8]"
                    style={{
                      marginBottom: 8,
                      borderLeft: "2px solid rgba(253,203,110,0.4)",
                      paddingLeft: 10,
                      cursor: onJumpTo ? "pointer" : undefined,
                    }}
                    onClick={() => onJumpTo?.(bm.id)}
                  >
                    「{bm.excerpt}」
                    {onJumpTo && (
                      <span className="font-gothic text-[10px] text-white/20" style={{ marginLeft: 6 }}>
                        → 該当箇所へ
                      </span>
                    )}
                  </div>

                  {/* Note */}
                  {editingId === bm.id ? (
                    <div style={{ marginBottom: 8 }}>
                      <textarea
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full rounded-lg font-gothic text-[12px] text-white/70 placeholder:text-white/20 border-none outline-none resize-none"
                        style={{
                          padding: "8px 10px",
                          background: "rgba(255,255,255,0.06)",
                          minHeight: 60,
                        }}
                        placeholder="メモを入力..."
                      />
                      <div className="flex justify-end" style={{ gap: 8, marginTop: 6 }}>
                        <button
                          onClick={() => setEditingId(null)}
                          className="font-gothic text-[11px] text-white/30 border-none cursor-pointer rounded-md"
                          style={{ padding: "5px 10px", background: "rgba(255,255,255,0.04)" }}
                        >
                          キャンセル
                        </button>
                        <button
                          onClick={saveEdit}
                          className="font-gothic text-[11px] font-semibold border-none cursor-pointer rounded-md"
                          style={{ padding: "5px 10px", background: "rgba(253,203,110,0.15)", color: "#FDCB6E" }}
                        >
                          保存
                        </button>
                      </div>
                    </div>
                  ) : bm.note ? (
                    <div
                      className="font-gothic text-[12px] text-white/40 leading-[1.6]"
                      style={{ marginBottom: 8 }}
                    >
                      {bm.note}
                    </div>
                  ) : null}

                  {/* Actions */}
                  <div className="flex items-center justify-between">
                    <div className="font-gothic text-[10px] text-white/15">
                      {timeAgo(bm.createdAt)}
                    </div>
                    <div className="flex items-center" style={{ gap: 6 }}>
                      {editingId !== bm.id && (
                        <button
                          onClick={() => startEdit(bm)}
                          className="font-gothic text-[10px] text-white/25 border-none cursor-pointer rounded"
                          style={{ padding: "3px 8px", background: "rgba(255,255,255,0.04)" }}
                        >
                          {bm.note ? "編集" : "メモ追加"}
                        </button>
                      )}
                      <button
                        onClick={() => onRemove(bm.id)}
                        className="font-gothic text-[10px] border-none cursor-pointer rounded"
                        style={{ padding: "3px 8px", background: "rgba(255,80,80,0.06)", color: "rgba(255,80,80,0.5)" }}
                      >
                        削除
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
