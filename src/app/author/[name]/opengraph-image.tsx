import { getAllAuthors, getAuthorInfo } from "@/lib/data";
import { ogImage, OgHeadline, OG, loadPublicImage } from "@/lib/og";

export const alt = "ひとふみ";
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
  const info = getAuthorInfo(name);

  if (!entry) {
    return ogImage({ text: "", body: <OgHeadline>ひとふみ</OgHeadline> });
  }

  const portrait = info?.image ? await loadPublicImage(info.image) : null;
  const years = info ? `${info.birth_year}–${info.death_year > 0 ? info.death_year : ""}` : "";
  const kana = info ? `${info.name_kana}　${years}` : "";
  const description = info
    ? info.description.length > 92
      ? info.description.slice(0, 92) + "…"
      : info.description
    : "";

  return ogImage({
    label: "作家",
    footer: `${entry.works.length}作品の${entry.works.some((w) => w.partial) ? "本文" : "全文"}と一文が読めます`,
    text: name + kana + description,
    body: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          {portrait ? (
            <img
              src={portrait}
              width={160}
              height={160}
              alt=""
              style={{ borderRadius: 16, objectFit: "cover", border: `1px solid ${OG.line}` }}
            />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <OgHeadline size={name.length <= 5 ? 96 : 76}>{name}</OgHeadline>
            {kana ? <div style={{ display: "flex", marginTop: 14, fontSize: 28, color: OG.mute }}>{kana}</div> : null}
          </div>
        </div>
        {description ? (
          <div style={{ display: "flex", marginTop: 36, maxWidth: 1020, fontSize: 28, lineHeight: 1.65 }}>
            {description}
          </div>
        ) : null}
      </div>
    ),
  });
}
