import { getGenreSummary } from "@/lib/data";
import { ogImage, OgHeadline, OgSub, OgList } from "@/lib/og";

export const alt = "ジャンルで探す | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const items = getGenreSummary().map((g) => `${g.genre} ${g.count}`);
  const sub = "名作文学をジャンルから読む";

  return ogImage({
    footer: "hitofumi.jp",
    text: "ジャンルで探す" + sub + items.join(""),
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline>ジャンルで探す</OgHeadline>
        <OgSub>{sub}</OgSub>
        <OgList items={items} />
      </div>
    ),
  });
}
