import { ImageResponse } from "next/og";
import { getAllAuthors, getAuthorInfo } from "@/lib/data";
import { getFamousQuotes } from "@/lib/famous-quotes";

export const alt = "名言集 | ひとふみ";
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
  const famousQuotes = getFamousQuotes(name);
  const punchlineCount = entry
    ? entry.works.reduce((s, w) => s + w.punchlines.length, 0)
    : 0;

  const topQuote = famousQuotes[0]?.quote ?? "";
  const displayQuote =
    topQuote.length > 35 ? topQuote.slice(0, 35) + "..." : topQuote;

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
              fontSize: 28,
              color: "rgba(255,255,255,0.5)",
              marginBottom: 16,
            }}
          >
            名言・名文集
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 80,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.2,
              marginBottom: 16,
            }}
          >
            {name}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 32,
              color: "rgba(255,255,255,0.6)",
            }}
          >
            {`${entry?.works.length ?? 0}作品から厳選・名言${punchlineCount}選`}
          </div>
        </div>

        {displayQuote && (
          <div
            style={{
              display: "flex",
              fontSize: 30,
              color: "rgba(255,255,255,0.4)",
              lineHeight: 1.6,
            }}
          >
            {`「${displayQuote}」`}
          </div>
        )}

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
              fontSize: 28,
              color: "rgba(255,255,255,0.35)",
            }}
          >
            ひとふみ
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
