import { getAllWorks, getAllAuthors } from "@/lib/data";
import { ogImage, OgHeadline, OgSub } from "@/lib/og";

export const alt = "ひとふみ — 一文から始まる読書体験";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const workCount = getAllWorks().length;
  const authorCount = getAllAuthors().length;
  const headline = "一文から始まる読書体験";
  const sub = `名作文学${workCount}作品、${authorCount}人の作家の全文が無料で読めます`;

  return ogImage({
    footer: "hitofumi.jp",
    text: headline + sub,
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline size={92}>{headline}</OgHeadline>
        <OgSub>{sub}</OgSub>
      </div>
    ),
  });
}
