"use client";

import { useState, useMemo } from "react";
import type { WorkMeta, AuthorInfo, Genre } from "@/types/content";
import DetailHeader from "@/components/DetailHeader";
import Breadcrumbs from "@/components/Breadcrumbs";
import GenreTag from "@/components/GenreTag";
import SentenceItem from "@/components/SentenceItem";
import WorkRow from "@/components/WorkRow";
import AuthorImage from "@/components/AuthorImage";
import Phrases from "@/components/Phrases";
import ShareButton from "@/components/ShareButton";
import Link from "next/link";

interface Props {
  name: string;
  info: AuthorInfo | null;
  works: WorkMeta[];
}

export default function AuthorDetailView({ name, info, works }: Props) {
  // Genre filter for this author's works
  const genres = useMemo(() => {
    const set = new Set<Genre>();
    works.forEach((w) => set.add(w.genre));
    return Array.from(set);
  }, [works]);

  const [selectedGenre, setSelectedGenre] = useState<Genre | null>(null);

  const filteredWorks = selectedGenre
    ? works.filter((w) => w.genre === selectedGenre)
    : works;

  // Collect all punchlines from this author's works
  const allPunchlines = useMemo(() => {
    return works.flatMap((w) =>
      w.punchlines.map((pl) => ({ ...pl, work: w }))
    );
  }, [works]);

  // Show up to 8 representative punchlines
  const displayPunchlines = allPunchlines.slice(0, 8);

  const facts: { label: string; value: string; unit: string }[] = [
    ...(info ? [{ label: "生まれ", value: String(info.birth_year), unit: "年" }] : []),
    ...(info ? [{ label: "没年", value: String(info.death_year), unit: "年" }] : []),
    { label: "作品", value: String(works.length), unit: "作" },
  ];

  const meigenHref = `/author/${encodeURIComponent(name)}/meigen`;

  return (
    <div className="min-h-dvh pb-[calc(64px+env(safe-area-inset-bottom,0px))] lg:pb-24">
      <DetailHeader
        backHref="/authors"
        right={<ShareButton title={`${name}｜ひとふみ`} text={`${name}の作品と一文\n\n#ひとふみ #文学`} />}
      />

      <div className="wrap pt-2 lg:pt-6">
        <Breadcrumbs items={[{ label: "ホーム", href: "/" }, { label: "作者一覧", href: "/authors" }, { label: name }]} />
      </div>

      <div className="wrap grid grid-cols-1 gap-12 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 lg:pt-14">
        {/* 左: 名前と基本情報 */}
        <div className="lg:sticky lg:top-[calc(104px+var(--safe-top))] lg:self-start">
          <AuthorImage src={info?.image} name={name} size={96} />
          <h1 className="sentence sentence-display mt-6 text-[38px] font-extrabold leading-[1.3] md:text-[52px] lg:text-[60px] lg:leading-[1.22]">
            <Phrases text={name} />
          </h1>
          {info?.name_kana && <p className="mt-2 text-[14px] text-mute">{info.name_kana}</p>}

          <dl className="mt-8 grid grid-cols-3 border-t border-ink lg:mt-12">
            {facts.map((f) => (
              <div key={f.label} className="pt-3">
                <dt className="text-[12px] text-mute">{f.label}</dt>
                <dd className="mt-1 text-[12px]">
                  <span className="num mr-0.5 text-[24px] font-medium leading-none lg:text-[28px]">{f.value}</span>
                  {f.unit}
                </dd>
              </div>
            ))}
          </dl>

          {genres.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {genres.map((g) => (
                <li key={g}>
                  <GenreTag genre={g} />
                </li>
              ))}
            </ul>
          )}

          <Link href={meigenHref} className="btn btn-line mt-8 w-full lg:mt-10">
            <span className="min-w-0 truncate">{name}の名言・名文集</span>
            <span className="num shrink-0 font-medium opacity-60">{allPunchlines.length}選</span>
          </Link>
        </div>

        {/* 右: 紹介・作品・一文 */}
        <div>
          {info && (
            <section>
              <h2 className="text-[15px] font-black">どんな作家か</h2>
              <p className="mt-3 max-w-[38em] text-[15px] leading-[2.05] lg:text-[16px]">{info.description}</p>
            </section>
          )}

          <section className={info ? "mt-16 lg:mt-20" : ""}>
            <h2 className="text-[15px] font-black">
              作品
              <span className="num ml-2 font-medium text-mute">{filteredWorks.length}</span>
            </h2>

            {/* Genre filter (only show if author has multiple genres) */}
            {genres.length > 1 && (
              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="ジャンル">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={selectedGenre === null}
                  onClick={() => setSelectedGenre(null)}
                >
                  すべて
                </button>
                {genres.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className="chip"
                    aria-pressed={selectedGenre === g}
                    onClick={() => setSelectedGenre(g)}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 border-b border-line">
              {filteredWorks.map((w) => (
                <WorkRow
                  key={w.work_id}
                  work={w}
                  hideAuthor
                  note={w.year > 0 ? `${w.year}年　${w.genre}` : w.genre}
                />
              ))}
            </div>
          </section>

          {/* Punchlines section */}
          {displayPunchlines.length > 0 && (
            <section className="mt-16 lg:mt-20">
              <div className="mb-2 flex items-end justify-between gap-4">
                <h2 className="text-[15px] font-black">{name}の一文</h2>
                <Link
                  href={meigenHref}
                  className="shrink-0 pb-0.5 text-[13px] font-bold underline decoration-line decoration-1 underline-offset-[6px] transition-colors hover:decoration-ink"
                >
                  すべて見る
                </Link>
              </div>
              <div>
                {displayPunchlines.map((pl) => (
                  <SentenceItem key={pl.id} punchline={pl} work={pl.work} size="sm" />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
