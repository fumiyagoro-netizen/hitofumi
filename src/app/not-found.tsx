import Link from "next/link";
import { getAllWorks } from "@/lib/data";
import SiteHeader from "@/components/SiteHeader";
import SectionHead from "@/components/SectionHead";
import WorkRow from "@/components/WorkRow";

export default function NotFound() {
  const works = getAllWorks().slice(0, 6);

  return (
    <div className="min-h-dvh pb-nav">
      <SiteHeader />

      <div className="wrap pb-16 pt-10 lg:pb-24 lg:pt-20">
        <p className="num text-[56px] font-medium leading-none text-mute lg:text-[80px]">404</p>
        <h1 className="mt-6 text-[26px] font-black leading-[1.4] tracking-[0.02em] [word-break:keep-all] [overflow-wrap:anywhere] lg:text-[40px]">
          お探しのページが<wbr />見つかりません
        </h1>
        <p className="mt-3 max-w-[36em] text-[15px] leading-[1.9] text-mute">
          URLが変更・削除された可能性があります。以下のリンクからお探しの内容をお試しください。
        </p>

        <nav aria-label="ページの候補" className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/" className="btn btn-solid">
            トップページへ
          </Link>
          <Link href="/works" className="btn btn-line">
            作品一覧を見る
          </Link>
          <Link href="/search" className="btn btn-line">
            キーワードで検索
          </Link>
        </nav>
      </div>

      <section className="wrap">
        <SectionHead title="おすすめ作品" />
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
          {works.map((w) => (
            <WorkRow key={w.work_id} work={w} />
          ))}
        </div>
      </section>
    </div>
  );
}
