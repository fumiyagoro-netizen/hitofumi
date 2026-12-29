import { ogImage, OgHeadline, OgSub } from "@/lib/og";

export const alt = "ひとふみ — 一文から始まる読書体験";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const headline = "一文から始まる読書体験";
  const sub = "太宰治、夏目漱石、芥川龍之介。名作の全文が無料で読めます";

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
