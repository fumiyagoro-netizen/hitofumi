"use client";

import { useUserData } from "@/contexts/UserDataContext";
import { getPunchline } from "@/lib/data";
import BackButton from "@/components/BackButton";
import PunchlineCard from "@/components/PunchlineCard";

export default function FavoritesView() {
  const { favorites } = useUserData();

  const items = favorites
    .map((id) => getPunchline(id))
    .filter(Boolean) as NonNullable<ReturnType<typeof getPunchline>>[];

  return (
    <div className="min-h-dvh">
      <div
        className="sticky top-0 z-10 bg-[rgba(11,11,13,0.9)] backdrop-blur-[20px] border-b border-white/[0.04]"
        style={{ padding: "12px 20px" }}
      >
        <div className="flex items-center justify-between">
          <BackButton href="/" />
          <div className="font-gothic text-[11px] text-white/30 truncate flex-1 text-center" style={{ padding: "0 12px" }}>
            お気に入り
          </div>
          <div className="w-10" />
        </div>
      </div>

      <div style={{ padding: "20px 20px 80px" }}>
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center" style={{ padding: "80px 20px" }}>
            <div className="text-[40px] mb-4" style={{ opacity: 0.15 }}>♡</div>
            <div className="font-gothic text-[14px] text-white/30 text-center">
              お気に入りはまだありません
            </div>
            <div className="font-gothic text-[12px] text-white/15 text-center" style={{ marginTop: 6 }}>
              パンチライン画面のハートを<br />タップして保存できます
            </div>
          </div>
        ) : (
          <>
            <div className="font-gothic text-[13px] text-white/25" style={{ marginBottom: 16 }}>
              {items.length}件のお気に入り
            </div>
            <div className="grid grid-cols-2" style={{ gap: 12 }}>
              {items.map((pl) => (
                <PunchlineCard key={pl.id} punchline={pl} work={pl.work} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
