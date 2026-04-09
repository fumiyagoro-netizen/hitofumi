import { ImageResponse } from "next/og";
import { getGenreSummary } from "@/lib/data";

export const alt = "ジャンルで探す | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const genres = getGenreSummary();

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
          <div style={{ display: "flex", fontSize: 72, fontWeight: 800, color: "#ffffff", lineHeight: 1.2, marginBottom: 20 }}>
            ジャンルで探す
          </div>
          <div style={{ display: "flex", fontSize: 34, color: "rgba(255,255,255,0.65)" }}>
            名作文学をジャンルから読む
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
          {genres.map((g) => (
            <div
              key={g.genre}
              style={{
                display: "flex",
                fontSize: 28,
                color: "rgba(255,255,255,0.55)",
                padding: "10px 24px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.15)",
              }}
            >
              {`${g.genre}(${g.count})`}
            </div>
          ))}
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
