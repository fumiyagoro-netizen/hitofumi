import { getAllAuthors } from "@/lib/data";
import { getFamousQuotes } from "@/lib/famous-quotes";
import { ogImage, OgHeadline, OgPhrases } from "@/lib/og";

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
  const entry = getAllAuthors().find((a) => a.name === name);
  const famousQuotes = getFamousQuotes(name);
  const punchlineCount = entry ? entry.works.reduce((s, w) => s + w.punchlines.length, 0) : 0;
  const top = famousQuotes[0]?.quote ?? "";
  const quote = top.length > 40 ? top.slice(0, 40) + "…" : top;

  return ogImage({
    label: "名言・名文集",
    footer: `${entry?.works.length ?? 0}作品から選んだ一文 ${punchlineCount}件`,
    text: name + quote + "「」",
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline size={name.length <= 5 ? 96 : 76}>{name}</OgHeadline>
        {quote ? <OgPhrases text={`「${quote}」`} fontSize={36} lineHeight={1.6} marginTop={36} /> : null}
      </div>
    ),
  });
}
