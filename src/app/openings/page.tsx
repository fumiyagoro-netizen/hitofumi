import type { Metadata } from "next";
import { getOpeningGroups } from "@/lib/data";
import SiteHeader from "@/components/SiteHeader";
import OpeningsList from "./OpeningsList";
import JsonLd from "@/components/JsonLd";

const TITLE = "名作の書き出し一覧 — 小説・童話・随筆の最初の一文と、意味・原文";
const DESCRIPTION =
  "『吾輩は猫である』『走れメロス』『人間失格』など、名作文学の書き出し（冒頭の一文）を集めました。読みやすく直した文と原文を並べ、一文ごとに意味の解説が読めます。";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/openings" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
  alternates: { canonical: "/openings" },
};

/** すべての作品の書きだし。一文から、意味と原文のページへ */
export default function OpeningsPage() {
  const groups = getOpeningGroups();

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "名作の書き出し一覧",
    description: DESCRIPTION,
    url: "https://hitofumi.jp/openings",
    numberOfItems: groups.reduce((sum, g) => sum + g.items.length, 0),
    isPartOf: { "@type": "WebSite", name: "ひとふみ", url: "https://hitofumi.jp" },
  };

  return (
    <div className="min-h-dvh pb-nav">
      <JsonLd data={collectionJsonLd} />
      <SiteHeader />

      <div className="wrap pt-6 lg:pt-12">
        <h1 className="text-[28px] font-black leading-[1.3] tracking-[0.02em] lg:text-[40px]">名作の書きだし</h1>
        <p className="mt-2 text-[13px] leading-[1.8] text-mute">読みやすく直した文に、原文を並べました。押すと、意味が読めます。</p>
      </div>

      <OpeningsList groups={groups} />
    </div>
  );
}
