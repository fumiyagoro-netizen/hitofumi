import { ImageResponse } from "next/og";
import { getWork } from "@/lib/data";

export const alt = "ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const work = getWork(id);

  if (!work) {
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0B0B0D", color: "#fff", fontSize: 64 }}>
          ひとふみ
        </div>
      ),
      { ...size }
    );
  }

  const topPunchline = work.punchlines[0];
  const quoteText = topPunchline
    ? topPunchline.text.length > 40
      ? topPunchline.text.slice(0, 40) + "…"
      : topPunchline.text
    : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: `linear-gradient(160deg, ${work.gradient[0]}, ${work.gradient[1]})`,
          padding: "56px 72px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.7)", marginBottom: 16 }}>
            {work.genre}
          </div>
          <div style={{ display: "flex", fontSize: work.title.length > 8 ? 72 : 88, fontWeight: 800, color: "#ffffff", lineHeight: 1.2, marginBottom: 16 }}>
            {work.title}
          </div>
          <div style={{ display: "flex", fontSize: 36, color: "rgba(255,255,255,0.7)" }}>
            {work.author}{work.year > 0 ? ` (${work.year})` : ""}
          </div>
        </div>

        <div style={{ display: "flex", fontSize: 34, color: "rgba(255,255,255,0.5)", lineHeight: 1.6 }}>
          {quoteText ? `「${quoteText}」` : ""}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.45)" }}>
            あらすじ・名言・全文が読める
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
