import { getPunchline } from "@/lib/data";
import { ogImage, OgHeadline, OgPhrases } from "@/lib/og";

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
    return ogImage({ text: "", body: <OgHeadline>ひとふみ</OgHeadline> });
  }

  const { text, work } = data;
  const fontSize = text.length <= 20 ? 76 : text.length <= 36 ? 64 : text.length <= 60 ? 54 : text.length <= 90 ? 46 : 38;
  const footer = `${work.author}『${work.title}』`;

  return ogImage({
    footer,
    text,
    body: <OgPhrases text={text} fontSize={fontSize} />,
  });
}
