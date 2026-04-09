import { ImageResponse } from "next/og";
import { getAllAuthors } from "@/lib/data";

export const alt = "作者一覧 | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const authors = getAllAuthors();
  const names = authors.slice(0, 8).map((a) => a.name);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(160deg, #2a1a2e, #0B0B0D)",
          padding: "56px 72px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 72, fontWeight: 800, color: "#ffffff", lineHeight: 1.2, marginBottom: 20 }}>
            作者一覧
          </div>
          <div style={{ display: "flex", fontSize: 34, color: "rgba(255,255,255,0.65)" }}>
            {`${authors.length}名の作家の作品が読める`}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
          {names.map((n) => (
            <div
              key={n}
              style={{
                display: "flex",
                fontSize: 26,
                color: "rgba(255,255,255,0.5)",
                padding: "8px 20px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.15)",
              }}
            >
              {n}
            </div>
          ))}
          <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.35)", padding: "8px 20px" }}>
            ...
          </div>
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
