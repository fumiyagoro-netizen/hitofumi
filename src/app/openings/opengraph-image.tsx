import { ogImage, OgHeadline, OgSub, OgList } from "@/lib/og";

export const alt = "名作の書きだし | ひとふみ";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const titles = ["『吾輩は猫である』", "『走れメロス』", "『人間失格』", "『羅生門』", "『銀河鉄道の夜』", "『山月記』"];
  const sub = "最初の一文と、その意味・原文が読めます";

  return ogImage({
    footer: "hitofumi.jp",
    text: "名作の書きだし" + sub + titles.join(""),
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <OgHeadline>名作の書きだし</OgHeadline>
        <OgSub>{sub}</OgSub>
        <OgList items={titles} />
      </div>
    ),
  });
}
