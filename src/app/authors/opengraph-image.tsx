import { getAllAuthors } from "@/lib/data";
import { ogImage, OgHeadline, OgSub, OgList } from "@/lib/og";

export const alt = "作者一覧 | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const authors = getAllAuthors();
  const names = authors.slice(0, 8).map((a) => a.name);
  const sub = `${authors.length}人の作家の作品が読めます`;

  return ogImage({
    footer: "hitofumi.jp",
    text: "作者一覧" + sub + names.join(""),
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline>作者一覧</OgHeadline>
        <OgSub>{sub}</OgSub>
        <OgList items={names} />
      </div>
    ),
  });
}
