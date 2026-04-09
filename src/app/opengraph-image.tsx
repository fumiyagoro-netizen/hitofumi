import { ImageResponse } from "next/og";
import { getAllWorks, getAllAuthors } from "@/lib/data";

export const alt = "ひとふみ — 一文から始まる読書体験";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const workCount = getAllWorks().length;
  const authorCount = getAllAuthors().length;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(160deg, #2a1a3e, #0B0B0D)",
          padding: "56px 72px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: 96,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.2,
              marginBottom: 24,
            }}
          >
            ひとふみ
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 40,
              color: "rgba(255,255,255,0.7)",
              marginBottom: 12,
            }}
          >
            一文から始まる読書体験
          </div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: 30,
            color: "rgba(255,255,255,0.5)",
            lineHeight: 1.6,
          }}
        >
          {`名作文学${workCount}作品以上・${authorCount}名の作家の全文が無料で読める`}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "flex-end",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 26,
              color: "rgba(255,255,255,0.35)",
            }}
          >
            hitofumi.jp
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
