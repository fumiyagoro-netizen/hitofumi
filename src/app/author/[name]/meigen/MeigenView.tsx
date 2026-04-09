"use client";

import type { WorkMeta, Punchline, AuthorInfo } from "@/types/content";
import type { FamousQuote } from "@/lib/famous-quotes";
import BackButton from "@/components/BackButton";
import Breadcrumbs from "@/components/Breadcrumbs";
import PunchlineCard from "@/components/PunchlineCard";
import AuthorImage from "@/components/AuthorImage";
import Link from "next/link";
import { useState, useMemo } from "react";

interface Props {
  name: string;
  info: AuthorInfo | null;
  works: WorkMeta[];
  punchlines: (Punchline & { work: WorkMeta })[];
  famousQuotes: FamousQuote[];
}

export default function MeigenView({
  name,
  info,
  works,
  punchlines,
  famousQuotes,
}: Props) {
  const [selectedWork, setSelectedWork] = useState<string | null>(null);

  const filteredPunchlines = useMemo(
    () =>
      selectedWork
        ? punchlines.filter((pl) => pl.work.work_id === selectedWork)
        : punchlines,
    [punchlines, selectedWork]
  );

  // Group punchlines by work for section display
  const punchlinesByWork = useMemo(() => {
    const map = new Map<string, { work: WorkMeta; punchlines: (Punchline & { work: WorkMeta })[] }>();
    for (const pl of punchlines) {
      const existing = map.get(pl.work.work_id);
      if (existing) {
        existing.punchlines.push(pl);
      } else {
        map.set(pl.work.work_id, { work: pl.work, punchlines: [pl] });
      }
    }
    return Array.from(map.values());
  }, [punchlines]);

  const authorParam = encodeURIComponent(name);

  return (
    <div className="min-h-dvh animate-fade-up" style={{ paddingBottom: 80 }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 bg-[rgba(19,19,22,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "8px 20px 12px" }}
      >
        <div style={{ marginBottom: 6 }}>
          <Breadcrumbs
            items={[
              { label: "ホーム", href: "/" },
              { label: "作者一覧", href: "/authors" },
              { label: name, href: `/author/${authorParam}` },
              { label: "名言集" },
            ]}
          />
        </div>
        <div className="flex items-center justify-between">
          <BackButton href={`/author/${authorParam}`} />
          <div
            className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center"
            style={{ padding: "0 12px" }}
          >
            名言・名文集
          </div>
          <div className="w-10" />
        </div>
      </div>

      {/* Author Hero */}
      <div
        style={{
          padding: "28px 24px 20px",
          display: "flex",
          alignItems: "center",
          gap: 16,
        }}
      >
        <AuthorImage src={info?.image} name={name} size={56} />
        <div>
          <h1
            className="font-gothic"
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "var(--color-text)",
              margin: 0,
            }}
          >
            {name}の名言・名文集
          </h1>
          <p
            className="font-gothic"
            style={{
              fontSize: 13,
              color: "var(--color-muted)",
              margin: "4px 0 0",
            }}
          >
            {works.length}作品から厳選・{punchlines.length}の名言
          </p>
        </div>
      </div>

      {/* Famous Quotes Section */}
      {famousQuotes.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ padding: "0 24px", marginBottom: 12 }}>
            <h2
              className="font-gothic"
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: "var(--color-text)",
                margin: 0,
                opacity: 0.8,
              }}
            >
              {name}の有名な名言
            </h2>
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 10, padding: "0 24px", scrollSnapType: "x mandatory" }}
          >
            {famousQuotes.map((fq, i) => (
              <div
                key={i}
                className="flex-shrink-0 rounded-xl"
                style={{
                  width: 260,
                  padding: "16px 18px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  scrollSnapAlign: "start",
                }}
              >
                <p
                  className="font-mincho"
                  style={{
                    fontSize: 14,
                    lineHeight: 1.8,
                    color: "var(--color-text)",
                    margin: 0,
                    opacity: 0.9,
                    display: "-webkit-box",
                    WebkitLineClamp: 4,
                    WebkitBoxOrient: "vertical" as const,
                    overflow: "hidden",
                  }}
                >
                  {fq.quote}
                </p>
                <p
                  className="font-gothic"
                  style={{
                    fontSize: 11,
                    color: "var(--color-muted)",
                    margin: "8px 0 0",
                  }}
                >
                  — {fq.source}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Work filter chips */}
      {works.length > 1 && (
        <div style={{ padding: "0 24px", marginBottom: 16 }}>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 8 }}
          >
            <button
              onClick={() => setSelectedWork(null)}
              className="flex-shrink-0 font-gothic border-none cursor-pointer rounded-full transition-all duration-200"
              style={{
                padding: "6px 14px",
                fontSize: 12,
                fontWeight: 600,
                background: !selectedWork
                  ? "rgba(162,155,254,0.15)"
                  : "rgba(255,255,255,0.04)",
                color: !selectedWork
                  ? "var(--color-accent)"
                  : "var(--color-muted)",
                border: !selectedWork
                  ? "1px solid rgba(162,155,254,0.3)"
                  : "1px solid rgba(255,255,255,0.08)",
              }}
            >
              すべて
            </button>
            {works.map((w) => (
              <button
                key={w.work_id}
                onClick={() =>
                  setSelectedWork(
                    selectedWork === w.work_id ? null : w.work_id
                  )
                }
                className="flex-shrink-0 font-gothic border-none cursor-pointer rounded-full transition-all duration-200"
                style={{
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 600,
                  background:
                    selectedWork === w.work_id
                      ? "rgba(162,155,254,0.15)"
                      : "rgba(255,255,255,0.04)",
                  color:
                    selectedWork === w.work_id
                      ? "var(--color-accent)"
                      : "var(--color-muted)",
                  border:
                    selectedWork === w.work_id
                      ? "1px solid rgba(162,155,254,0.3)"
                      : "1px solid rgba(255,255,255,0.08)",
                }}
              >
                {w.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Punchlines - grouped by work, horizontal scroll per group */}
      {selectedWork ? (
        // Filtered: show horizontal grid
        <div style={{ padding: "0 24px", marginBottom: 28 }}>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{ gap: 14, scrollSnapType: "x mandatory" }}
          >
            {filteredPunchlines.map((pl) => (
              <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                <PunchlineCard
                  punchline={pl}
                  work={pl.work}
                  href={`/punchline/${pl.id}?author=${authorParam}`}
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        // All: grouped by work
        punchlinesByWork.map(({ work, punchlines: wPunchlines }) => (
          <div key={work.work_id} style={{ marginBottom: 28 }}>
            <div style={{ padding: "0 24px", marginBottom: 10 }}>
              <Link
                href={`/work/${work.work_id}`}
                className="font-gothic no-underline"
                style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text)", opacity: 0.7 }}
              >
                {work.title}
                <span style={{ fontSize: 11, color: "var(--color-muted)", marginLeft: 6 }}>
                  {wPunchlines.length}選
                </span>
              </Link>
            </div>
            <div
              className="flex overflow-x-auto hide-scrollbar"
              style={{ gap: 14, padding: "0 24px", scrollSnapType: "x mandatory" }}
            >
              {wPunchlines.map((pl) => (
                <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                  <PunchlineCard
                    punchline={pl}
                    work={pl.work}
                    href={`/punchline/${pl.id}?author=${authorParam}`}
                  />
                </div>
              ))}
            </div>
          </div>
        ))
      )}

      {/* Works list */}
      <div style={{ padding: "16px 24px 0" }}>
        <h2
          className="font-gothic"
          style={{
            fontSize: 14,
            fontWeight: 700,
            color: "var(--color-text)",
            marginBottom: 14,
            opacity: 0.8,
          }}
        >
          {name}の作品
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {works.map((w) => (
            <Link
              key={w.work_id}
              href={`/work/${w.work_id}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 16px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
                textDecoration: "none",
              }}
            >
              <span
                className="font-gothic"
                style={{ fontSize: 14, color: "var(--color-text)" }}
              >
                {w.title}
              </span>
              <span
                className="font-gothic"
                style={{ fontSize: 12, color: "var(--color-muted)" }}
              >
                名言{w.punchlines.length}選
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
