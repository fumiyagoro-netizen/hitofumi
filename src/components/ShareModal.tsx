"use client";

import { useRef, useState, useCallback } from "react";
import type { Punchline, Work } from "@/types/content";
import ShareCard, { shareAsImage } from "./ShareCard";

interface ShareModalProps {
  punchline: Punchline;
  work: Work;
  onClose: () => void;
}

export default function ShareModal({ punchline, work, onClose }: ShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  }, []);

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement) => {
    canvasRef.current = canvas;
  }, []);

  const handleShareText = useCallback(async () => {
    const text = `\u300C${punchline.text}\u300D\u2500\u2500 ${work.author}\u300E${work.title}\u300F\n\n#\u3072\u3068\u3075\u307F #\u6587\u5B66`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // User cancelled or not supported, fall through to clipboard
      }
    }

    // Fallback: copy to clipboard
    try {
      await navigator.clipboard.writeText(text);
      showToast("\u30B3\u30D4\u30FC\u3057\u307E\u3057\u305F");
    } catch {
      showToast("\u30B3\u30D4\u30FC\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F");
    }
  }, [punchline, work, showToast]);

  const handleSaveImage = useCallback(async () => {
    if (!canvasRef.current) return;
    setSaving(true);
    const result = await shareAsImage(canvasRef.current, punchline, work);
    setSaving(false);
    if (result === "downloaded") {
      showToast("\u753B\u50CF\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F");
    } else if (result === "shared") {
      showToast("\u30B7\u30A7\u30A2\u3057\u307E\u3057\u305F");
    }
  }, [punchline, work, showToast]);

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
          background: "#1a1a1f",
          borderRadius: "20px 20px 0 0",
          padding: "24px 20px 40px",
          animation: "slideUp 0.3s ease",
        }}
      >
        {/* Handle bar */}
        <div
          style={{
            width: 36,
            height: 4,
            borderRadius: 2,
            background: "rgba(255,255,255,0.2)",
            margin: "0 auto 20px",
          }}
        />

        {/* Card preview */}
        <div style={{ marginBottom: 20, borderRadius: 12, overflow: "hidden" }}>
          <ShareCard
            punchline={punchline}
            work={work}
            onReady={handleCanvasReady}
          />
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 12 }}>
          <button
            onClick={handleShareText}
            style={{
              flex: 1,
              padding: "14px 16px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.1)",
              background: "rgba(255,255,255,0.06)",
              color: "#fff",
              fontSize: 14,
              fontFamily: "var(--font-gothic), sans-serif",
              fontWeight: 600,
              cursor: "pointer",
              transition: "background 0.15s",
            }}
          >
            {"\u30C6\u30AD\u30B9\u30C8\u3092\u30B7\u30A7\u30A2"}
          </button>
          <button
            onClick={handleSaveImage}
            disabled={saving}
            style={{
              flex: 1,
              padding: "14px 16px",
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg, #6C5CE7, #A29BFE)",
              color: "#fff",
              fontSize: 14,
              fontFamily: "var(--font-gothic), sans-serif",
              fontWeight: 600,
              cursor: saving ? "wait" : "pointer",
              opacity: saving ? 0.6 : 1,
              transition: "opacity 0.15s",
            }}
          >
            {saving ? "\u4FDD\u5B58\u4E2D..." : "\u753B\u50CF\u3092\u4FDD\u5B58"}
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div
            style={{
              position: "absolute",
              bottom: 120,
              left: "50%",
              transform: "translateX(-50%)",
              background: "rgba(0,0,0,0.85)",
              color: "#fff",
              padding: "10px 20px",
              borderRadius: 20,
              fontSize: 13,
              fontFamily: "var(--font-gothic), sans-serif",
              animation: "fadeIn 0.2s ease",
              whiteSpace: "nowrap",
            }}
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
