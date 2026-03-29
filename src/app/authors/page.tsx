import { getWorksByAuthor } from "@/lib/data";
import Link from "next/link";
import BackButton from "@/components/BackButton";

export default function AuthorsPage() {
  const authors = getWorksByAuthor();

  return (
    <div className="min-h-dvh">
      <div
        className="sticky top-0 z-10 bg-[rgba(11,11,13,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center justify-between">
          <BackButton href="/" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            作者一覧
          </div>
          <div className="w-10" />
        </div>
      </div>

      <div style={{ padding: "20px 20px 80px" }}>
        <div className="text-[18px] font-bold font-gothic" style={{ marginBottom: 20 }}>
          全{authors.length}人の作者
        </div>
        <div className="flex flex-col" style={{ gap: 24 }}>
          {authors.map((group) => (
            <div key={group.author}>
              <div className="flex items-center" style={{ gap: 10, marginBottom: 12 }}>
                <div className="font-gothic text-[15px] font-bold text-white/70">
                  {group.author}
                </div>
                <div className="font-gothic text-[11px] text-white/20">
                  {group.works.length}作品
                </div>
                <div className="flex-1 h-px bg-white/[0.04]" />
              </div>
              <div className="flex flex-col" style={{ gap: 8 }}>
                {group.works.map((w) => (
                  <Link
                    key={w.work_id}
                    href={`/work/${w.work_id}`}
                    className="flex items-center rounded-xl no-underline transition-transform duration-200 active:scale-[0.98]"
                    style={{
                      padding: "12px 14px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.04)",
                      gap: 12,
                    }}
                  >
                    <div
                      className="rounded-lg shrink-0"
                      style={{
                        width: 40,
                        height: 54,
                        background: `linear-gradient(150deg, ${w.gradient[0]}, ${w.gradient[1]})`,
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-mincho text-[14px] text-white/80 truncate">
                        {w.title}
                      </div>
                      <div className="font-gothic text-[10px] text-white/20" style={{ marginTop: 2 }}>
                        {w.year > 0 ? `${w.year}年` : ""}{w.reading_time_min > 0 ? ` / 約${w.reading_time_min}分` : ""}
                      </div>
                    </div>
                    <div className="font-gothic text-[10px] text-white/20 shrink-0">
                      {w.punchlines.length}フレーズ
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
