import { ImageResponse } from "next/og";
import { getGenreSummary, getAllWorks } from "@/lib/data";
import type { Genre } from "@/types/content";

export const alt = "ジャンル | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  const genre = decodeURIComponent(name) as Genre;
  const genres = getGenreSummary();
  const genreInfo = genres.find((g) => g.genre === genre);
  const works = getAllWorks().filter((w) => w.genre === genre);
  const titles = works.slice(0, 5).map((w) => w.title);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(160deg, #1a3a2e, #0B0B0D)",
          padding: "56px 72px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 32, color: "rgba(255,255,255,0.5)", marginBottom: 12 }}>
            ジャンル
          </div>
          <div style={{ display: "flex", fontSize: 80, fontWeight: 800, color: "#ffffff", lineHeight: 1.2, marginBottom: 16 }}>
            {genre}
          </div>
          <div style={{ display: "flex", fontSize: 34, color: "rgba(255,255,255,0.65)" }}>
            {`${genreInfo?.count ?? works.length}作品`}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
          {titles.map((t) => (
            <div
              key={t}
              style={{
                display: "flex",
                fontSize: 24,
                color: "rgba(255,255,255,0.5)",
                padding: "8px 18px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.15)",
              }}
            >
              {t}
            </div>
          ))}
          {works.length > 5 && (
            <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.3)", padding: "8px 18px" }}>
              {`他${works.length - 5}作品`}
            </div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.35)" }}>
            ひとふみ
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
