"use client";

import { useState } from "react";
import type { Punchline, Work } from "@/types/content";
import BackButton from "@/components/BackButton";
import Tag from "@/components/Tag";
import ShareModal from "@/components/ShareModal";
import Link from "next/link";

interface Props {
  punchline: Punchline;
  work: Work;
}

export default function PunchlineView({ punchline: pl, work }: Props) {
  const [showShareModal, setShowShareModal] = useState(false);

  return (
    <div
      className="h-dvh flex flex-col relative overflow-hidden"
      style={{
        background: `linear-gradient(160deg, ${pl.gradient[0]}, ${pl.gradient[1]})`,
      }}
    >
      {/* Radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: "radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.08), transparent 60%)",
        }}
      />

      {/* Top bar */}
      <div className="relative z-[2] px-5 py-3.5 flex justify-between shrink-0">
        <BackButton href="/" />
        <button
          onClick={() => setShowShareModal(true)}
          className="border-none rounded-lg cursor-pointer backdrop-blur-[8px] flex items-center gap-1.5"
          style={{
            background: "rgba(255,255,255,0.12)",
            padding: "6px 14px",
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          <span
            style={{
              color: "rgba(255,255,255,0.85)",
              fontSize: 12,
              fontFamily: "var(--font-gothic), sans-serif",
            }}
          >
            {"\u30B7\u30A7\u30A2"}
          </span>
        </button>
      </div>

      {/* Share Modal */}
      {showShareModal && (
        <ShareModal
          punchline={pl}
          work={work}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Main content — vertically centered in remaining space */}
      <div className="flex-1 flex flex-col justify-center items-center px-8 relative z-[1] animate-fade-up overflow-hidden">
        <div className="text-3xl mb-3 opacity-15">❝</div>
        <div className="font-mincho text-[26px] font-extrabold leading-[1.7] text-white text-center whitespace-pre-line mb-4 animate-float">
          {pl.text}
        </div>
        <div className="text-[13px] text-white/55 font-gothic mb-4">
          {work.author}「{work.title}」({work.year})
        </div>
        <div className="flex gap-2">
          <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.85)">
            {pl.emotion}
          </Tag>
          <Tag bg="rgba(255,255,255,0.15)" color="rgba(255,255,255,0.85)">
            {pl.situation}
          </Tag>
        </div>
      </div>

      {/* CTA — pinned to bottom */}
      <div
        className="relative z-[2] text-center animate-fade-up"
        style={{ animationDelay: "0.15s", padding: "16px 24px 48px", flexShrink: 0 }}
      >
        <Link
          href={`/punchline/${pl.id}/explanation`}
          className="inline-block rounded-[14px] px-10 py-4 text-[15px] font-gothic font-bold cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.97]"
          style={{
            background: "rgba(255,255,255,0.95)",
            color: pl.gradient[0],
            boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
          }}
        >
          この一文の背景を知る →
        </Link>
      </div>
    </div>
  );
}
