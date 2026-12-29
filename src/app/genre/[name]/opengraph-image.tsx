import { getAllWorks } from "@/lib/data";
import type { Genre } from "@/types/content";
import { ogImage, OgHeadline, OgSub, OgList } from "@/lib/og";

export const alt = "ジャンル | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  const genre = decodeURIComponent(name) as Genre;
  const works = getAllWorks().filter((w) => w.genre === genre);
  const titles = works.slice(0, 5).map((w) => `『${w.title}』`);
  if (works.length > 5) titles.push("ほか");
  const sub = "名作の全文が無料で読めます";

  return ogImage({
    label: "ジャンル",
    footer: "hitofumi.jp",
    text: genre + sub + titles.join(""),
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline>{genre}</OgHeadline>
        <OgSub>{sub}</OgSub>
        <OgList items={titles} />
      </div>
    ),
  });
}
