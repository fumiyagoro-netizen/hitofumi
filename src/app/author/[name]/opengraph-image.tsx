import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getAllAuthors, getAuthorInfo } from "@/lib/data";

export const alt = "ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadAuthorImage(imagePath: string): Promise<string | null> {
  try {
    const filePath = join(process.cwd(), "public", imagePath);
    const buf = await readFile(filePath);
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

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
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0B0B0D", color: "#fff", fontSize: 64 }}>
          ひとふみ
        </div>
      ),
      { ...size }
    );
  }

  const workTitles = entry.works.slice(0, 3).map((w) => `『${w.title}』`).join(" ");
  const gradient = entry.works[0]?.gradient ?? ["#2a1a3e", "#1a2a4e"];
  const imageDataUrl = info?.image ? await loadAuthorImage(info.image) : null;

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
          padding: "56px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          {imageDataUrl ? (
            <img
              src={imageDataUrl}
              width={140}
              height={140}
              style={{ borderRadius: 70, marginRight: 36 }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 140,
                height: 140,
                borderRadius: 70,
                background: "rgba(255,255,255,0.08)",
                marginRight: 36,
              }}
            >
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="8" r="4" fill="rgba(255,255,255,0.25)" />
                <path d="M4 21c0-4.418 3.582-7 8-7s8 2.582 8 7" fill="rgba(255,255,255,0.25)" />
              </svg>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: name.length > 6 ? 68 : 80, fontWeight: 800, color: "#ffffff", lineHeight: 1.2, marginBottom: 8 }}>
              {name}
            </div>
            <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.5)" }}>
              {info ? `${info.name_kana}　${info.birth_year}–${info.death_year > 0 ? info.death_year : ""}` : ""}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.6)", lineHeight: 1.8 }}>
          {info ? (info.description.length > 100 ? info.description.slice(0, 100) + "…" : info.description) : ""}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.4)", marginBottom: 8 }}>
              {entry.works.length}作品の全文・名言が読める
            </div>
            <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.55)" }}>
              {workTitles}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.4)" }}>
            ひとふみ
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
