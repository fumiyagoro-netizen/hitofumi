"use client";

import { useMemo } from "react";
import type { Work, Punchline } from "@/types/content";
import type { AutoShelf } from "@/lib/data";
import PunchlineCard from "@/components/PunchlineCard";
import Link from "next/link";
import { dateSeed, seededShuffle } from "@/lib/shuffle";

interface Props {
  shelves: AutoShelf[];
  works: Work[];
}

export default function HomeView({ shelves, works }: Props) {
  const seed = useMemo(() => dateSeed(), []);

  // 日替わりでシャッフルされた棚データ
  const displayShelves = useMemo(() => {
    return shelves.map((shelf, si) => {
      // 棚ごとにシードをずらしてシャッフル
      const shuffled = seededShuffle(shelf.punchlines, seed + si * 7919);
      // 「今日のひとふみ」は各作品から1つずつ選出
      if (si === 0) {
        const seen = new Set<string>();
        const picked: (Punchline & { work: Work })[] = [];
        for (const pl of shuffled) {
          if (!seen.has(pl.work.work_id)) {
            seen.add(pl.work.work_id);
            picked.push(pl);
          }
          if (picked.length >= 8) break;
        }
        return { ...shelf, punchlines: picked };
      }
      // 他の棚は最大8件
      return { ...shelf, punchlines: shuffled.slice(0, 8) };
    });
  }, [shelves, seed]);

  // ヒーローパンチライン（日替わり）
  const hero = displayShelves[0]?.punchlines[0];

  // 作品リストも日替わりでシャッフル
  const shuffledWorks = useMemo(
    () => seededShuffle(works, seed + 13),
    [works, seed],
  );

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header
        className="sticky top-0 z-50 flex items-center justify-between bg-[rgba(11,11,13,0.85)] backdrop-blur-[16px]"
        style={{ padding: "16px 24px" }}
      >
        <div>
          <div className="font-mincho text-xl font-extrabold tracking-wider">
            ひとふみ
          </div>
          <div className="font-gothic text-[8px] tracking-[0.2em] mt-0.5 text-white/25">
            一文から始まる読書体験
          </div>
        </div>
      </header>

      {/* Hero */}
      {hero && (
        <div
          className="animate-fade-up"
          style={{ padding: "20px 24px 28px", animationDelay: "0.05s" }}
        >
          <PunchlineCard punchline={hero} work={hero.work} size="hero" />
        </div>
      )}

      {/* Punchline shelves */}
      {displayShelves.map((shelf, si) => (
        <div
          key={shelf.title}
          className="animate-fade-up"
          style={{
            marginBottom: 32,
            animationDelay: `${0.1 + si * 0.08}s`,
          }}
        >
          <div style={{ padding: "0 24px", marginBottom: 14 }}>
            <div className="text-[15px] font-bold font-gothic">
              {shelf.title}
            </div>
          </div>
          <div
            className="flex overflow-x-auto hide-scrollbar"
            style={{
              gap: 14,
              padding: "0 24px",
              scrollSnapType: "x mandatory",
            }}
          >
            {shelf.punchlines.map((pl) => (
              <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                <PunchlineCard punchline={pl} work={pl.work} />
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Works shelf */}
      <div
        className="animate-fade-up"
        style={{ marginBottom: 32, animationDelay: "0.35s" }}
      >
        <div style={{ padding: "0 24px", marginBottom: 14 }}>
          <div className="text-[15px] font-bold font-gothic">作品から探す</div>
        </div>
        <div
          className="flex overflow-x-auto hide-scrollbar"
          style={{ gap: 14, padding: "0 24px" }}
        >
          {shuffledWorks.map((w) => (
            <Link
              key={w.work_id}
              href={`/work/${w.work_id}`}
              className="flex-shrink-0 transition-transform duration-200 hover:scale-[1.05] active:scale-[0.97]"
            >
              <div
                className="relative overflow-hidden flex flex-col justify-end rounded-xl"
                style={{
                  width: 120,
                  height: 170,
                  background: `linear-gradient(150deg, ${w.gradient[0]}, ${w.gradient[1]})`,
                  padding: 14,
                }}
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.1) 50%, transparent 100%)",
                  }}
                />
                <div className="relative z-[1]">
                  <div className="font-mincho text-xs font-bold leading-[1.45] text-white mb-0.5">
                    {w.title}
                  </div>
                  <div className="text-[10px] text-white/60 font-gothic">
                    {w.author}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div
        className="text-center border-t border-white/[0.03]"
        style={{ padding: "32px 0 24px" }}
      >
        <div className="text-[10px] text-white/[0.12] font-gothic">
          ひとふみ — Powered by 青空文庫
        </div>
      </div>
    </div>
  );
}
