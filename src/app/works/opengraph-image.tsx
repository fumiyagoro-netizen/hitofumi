import { getAllWorks } from "@/lib/data";
import { ogImage, OgHeadline, OgSub, OgList } from "@/lib/og";

export const alt = "作品一覧 | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const works = getAllWorks();
  const titles = works.slice(0, 6).map((w) => `『${w.title}』`);
  const sub = `名作文学${works.length}作品が無料で読めます`;

  return ogImage({
    footer: "hitofumi.jp",
    text: "作品一覧" + sub + titles.join(""),
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline>作品一覧</OgHeadline>
        <OgSub>{sub}</OgSub>
        <OgList items={titles} />
      </div>
    ),
  });
}
