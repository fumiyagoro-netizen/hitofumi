import { ImageResponse } from "next/og";
import { getPunchline } from "@/lib/data";

export const alt = "ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = getPunchline(id);

  if (!data) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#0B0B0D",
            color: "#fff",
            fontSize: 48,
          }}
        >
          ひとふみ
        </div>
      ),
      { ...size }
    );
  }

  const { text, gradient, work } = data;
  const lines = text.split("\n");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(160deg, ${gradient[0]}, ${gradient[1]})`,
          padding: "60px 80px",
          position: "relative",
        }}
      >
        {/* Subtle overlay glow */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background:
              "radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.08), transparent 60%)",
          }}
        />

        {/* Opening quote */}
        <div
          style={{
            fontSize: 80,
            color: "rgba(255,255,255,0.15)",
            marginBottom: -10,
            fontFamily: "serif",
          }}
        >
          {"\u201C"}
        </div>

        {/* Punchline text */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                fontSize: text.length > 40 ? 36 : text.length > 25 ? 42 : 48,
                fontWeight: 700,
                color: "#ffffff",
                textAlign: "center",
                lineHeight: 1.6,
                fontFamily: "serif",
              }}
            >
              {line}
            </div>
          ))}
        </div>

        {/* Author and work */}
        <div
          style={{
            marginTop: 40,
            fontSize: 22,
            color: "rgba(255,255,255,0.55)",
            textAlign: "center",
          }}
        >
          {work.author}{"\u300C"}{work.title}{"\u300D"}
        </div>

        {/* Branding */}
        <div
          style={{
            position: "absolute",
            bottom: 32,
            right: 48,
            fontSize: 20,
            color: "rgba(255,255,255,0.3)",
          }}
        >
          ひとふみ
        </div>
      </div>
    ),
    { ...size }
  );
}
