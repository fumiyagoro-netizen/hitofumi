import { getShelves, getAllWorks } from "@/lib/data";
import PunchlineCard from "@/components/PunchlineCard";
import Link from "next/link";

export default function Home() {
  const shelves = getShelves();
  const works = getAllWorks();
  const hero = shelves[0]?.punchlines[0];

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header className="sticky top-0 z-50 flex items-center justify-between bg-[rgba(11,11,13,0.85)] backdrop-blur-[16px]" style={{ padding: "16px 24px" }}>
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
        <div className="animate-fade-up" style={{ padding: "20px 24px 28px", animationDelay: "0.05s" }}>
          <PunchlineCard punchline={hero} work={hero.work} size="hero" />
        </div>
      )}

      {/* Punchline shelves */}
      {shelves.map((shelf, si) => (
        <div
          key={si}
          className="animate-fade-up"
          style={{ marginBottom: 32, animationDelay: `${0.1 + si * 0.08}s` }}
        >
          <div style={{ padding: "0 24px", marginBottom: 14 }}>
            <div className="text-[15px] font-bold font-gothic">{shelf.title}</div>
          </div>
          <div className="flex overflow-x-auto hide-scrollbar" style={{ gap: 14, padding: "0 24px", scrollSnapType: "x mandatory" }}>
            {shelf.punchlines.map((pl) => (
              <div key={pl.id} style={{ scrollSnapAlign: "start" }}>
                <PunchlineCard punchline={pl} work={pl.work} />
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Works shelf */}
      <div className="animate-fade-up" style={{ marginBottom: 32, animationDelay: "0.35s" }}>
        <div style={{ padding: "0 24px", marginBottom: 14 }}>
          <div className="text-[15px] font-bold font-gothic">作品から探す</div>
        </div>
        <div className="flex overflow-x-auto hide-scrollbar" style={{ gap: 14, padding: "0 24px" }}>
          {works.map((w) => (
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
                  style={{ background: "linear-gradient(to top, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.1) 50%, transparent 100%)" }}
                />
                <div className="relative z-[1]">
                  <div className="font-mincho text-xs font-bold leading-[1.45] text-white mb-0.5">
                    {w.title}
                  </div>
                  <div className="text-[10px] text-white/60 font-gothic">{w.author}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center border-t border-white/[0.03]" style={{ padding: "32px 0 24px" }}>
        <div className="text-[10px] text-white/[0.12] font-gothic">
          ひとふみ — Powered by 青空文庫
        </div>
      </div>
    </div>
  );
}
