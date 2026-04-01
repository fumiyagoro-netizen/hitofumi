import { ImageResponse } from "next/og";
import { getAllAuthors, getAuthorInfo } from "@/lib/data";

export const alt = "ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name: rawName } = await params;
  const name = decodeURIComponent(rawName);
  const authors = getAllAuthors();
  const entry = authors.find((a) => a.name === name);
  const info = getAuthorInfo(name);

  if (!entry) {
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0B0B0D", color: "#fff", fontSize: 48 }}>
          ひとふみ
        </div>
      ),
      { ...size }
    );
  }

  const workTitles = entry.works.slice(0, 4).map((w) => `『${w.title}』`).join("  ");
  const gradient = entry.works[0]?.gradient ?? ["#2a1a3e", "#1a2a4e"];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: `linear-gradient(160deg, ${gradient[0]}, #0B0B0D)`,
          padding: "60px 80px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: name.length > 6 ? 64 : 80, fontWeight: 800, color: "#ffffff", lineHeight: 1.2, marginBottom: 12 }}>
            {name}
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.4)" }}>
            {info ? `${info.name_kana}　${info.birth_year}–${info.death_year > 0 ? info.death_year : ""}` : ""}
          </div>
        </div>

        <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.5)", lineHeight: 1.8 }}>
          {info ? (info.description.length > 120 ? info.description.slice(0, 120) + "…" : info.description) : ""}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 18, color: "rgba(255,255,255,0.3)", marginBottom: 8 }}>
              {entry.works.length}作品の全文・名言が読める
            </div>
            <div style={{ display: "flex", fontSize: 20, color: "rgba(255,255,255,0.45)" }}>
              {workTitles}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.3)" }}>
            ひとふみ
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
