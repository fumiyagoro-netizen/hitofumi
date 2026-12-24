import { getWork } from "@/lib/data";
import { ogImage, OgHeadline, OgSub, OgPhrases } from "@/lib/og";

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
    return ogImage({ text: "", body: <OgHeadline>ひとふみ</OgHeadline> });
  }

  const top = work.punchlines[0]?.text ?? "";
  const quote = top.length > 44 ? top.slice(0, 44) + "…" : top;
  const titleSize = work.title.length <= 8 ? 104 : work.title.length <= 14 ? 84 : 64;
  const sub = `${work.author}${work.year > 0 ? `（${work.year}年）` : ""}`;

  return ogImage({
    label: work.genre,
    footer: work.partial ? "あらすじと一文、冒頭が読めます" : "あらすじと一文、全文が読めます",
    text: work.genre + work.title + sub + quote + "「」",
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline size={titleSize}>{work.title}</OgHeadline>
        <OgSub>{sub}</OgSub>
        {quote ? <OgPhrases text={`「${quote}」`} fontSize={34} lineHeight={1.6} marginTop={40} /> : null}
      </div>
    ),
  });
}
