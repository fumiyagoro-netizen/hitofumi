import type { Metadata } from "next";
import { getOpeningGroups } from "@/lib/data";
import SiteHeader from "@/components/SiteHeader";
import OpeningsList from "./OpeningsList";
import JsonLd from "@/components/JsonLd";

const TITLE = "名作の書き出し一覧 — 小説・童話・随筆の最初の一文と、意味・原文";
const DESCRIPTION =
  "『吾輩は猫である』『走れメロス』『人間失格』など、名作文学の書き出し（冒頭の一文）を、いまの言葉で読める形で集めました。一文ごとに、意味の解説と原文が読めます。";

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
        <p className="mt-2 text-[13px] leading-[1.8] text-mute">最初の一文を押すと、意味と原文が読めます。</p>
      </div>

      <nav className="hide-scrollbar mt-5 overflow-x-auto lg:mt-7" aria-label="ジャンル">
        <ul className="wrap flex w-max gap-2 lg:w-full lg:flex-wrap">
          {groups.map((g) => (
            <li key={g.key}>
              <a href={`#${g.key}`} className="chip no-underline">
                {g.title}
                <span className="num ml-1.5 opacity-60">{g.items.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <OpeningsList groups={groups} />
    </div>
  );
}
