"use client";

import type { WorkMeta, Punchline, AuthorInfo } from "@/types/content";
import type { FamousQuote } from "@/lib/famous-quotes";
import DetailHeader from "@/components/DetailHeader";
import Breadcrumbs from "@/components/Breadcrumbs";
import SentenceItem from "@/components/SentenceItem";
import WorkRow from "@/components/WorkRow";
import AuthorImage from "@/components/AuthorImage";
import ShareButton from "@/components/ShareButton";
import Link from "next/link";
import { useState, useMemo } from "react";

interface Props {
  name: string;
  info: AuthorInfo | null;
  works: WorkMeta[];
  punchlines: (Punchline & { work: WorkMeta })[];
  famousQuotes: FamousQuote[];
}

export default function MeigenView({
  name,
  info,
  works,
  punchlines,
  famousQuotes,
}: Props) {
  const [selectedWork, setSelectedWork] = useState<string | null>(null);

  const filteredPunchlines = useMemo(
    () =>
      selectedWork
        ? punchlines.filter((pl) => pl.work.work_id === selectedWork)
        : punchlines,
    [punchlines, selectedWork]
  );

  // Group punchlines by work for section display
  const punchlinesByWork = useMemo(() => {
    const map = new Map<string, { work: WorkMeta; punchlines: (Punchline & { work: WorkMeta })[] }>();
    for (const pl of punchlines) {
      const existing = map.get(pl.work.work_id);
      if (existing) {
        existing.punchlines.push(pl);
      } else {
        map.set(pl.work.work_id, { work: pl.work, punchlines: [pl] });
      }
    }
    return Array.from(map.values());
  }, [punchlines]);

  const authorParam = encodeURIComponent(name);
  const selected = selectedWork ? works.find((w) => w.work_id === selectedWork) : undefined;

  return (
    <div className="min-h-dvh pb-[calc(64px+env(safe-area-inset-bottom,0px))] lg:pb-24">
      <DetailHeader
        backHref={`/author/${authorParam}`}
        right={<ShareButton title={`${name}の名言・名文集｜ひとふみ`} text={`${name}の名言・名文集\n\n#ひとふみ #文学`} />}
      />

      <div className="wrap pt-2 lg:pt-6">
        <Breadcrumbs
          items={[
            { label: "ホーム", href: "/" },
            { label: "作者一覧", href: "/authors" },
            { label: name, href: `/author/${authorParam}` },
            { label: "名言集" },
          ]}
        />
      </div>

      {/* 見出し */}
      <div className="wrap flex items-center gap-5 pt-8 lg:gap-7 lg:pt-14">
        <Link href={`/author/${authorParam}`} className="shrink-0" aria-label={`${name}について`}>
          <AuthorImage src={info?.image} name={name} size={72} />
        </Link>
        <div className="min-w-0">
          <h1 className="text-[26px] font-black leading-[1.35] tracking-[0.02em] [word-break:keep-all] [overflow-wrap:anywhere] lg:text-[40px]">
            {name}の<wbr />名言・<wbr />名文集
          </h1>
          <p className="mt-1.5 text-[13px] text-mute">
            <span className="num text-ink">{works.length}</span>作品から厳選・
            <span className="num text-ink">{punchlines.length}</span>の名言
          </p>
        </div>
      </div>

      {/* Famous Quotes Section */}
      {famousQuotes.length > 0 && (
        <section className="wrap mt-14 lg:mt-20">
          <h2 className="text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:text-[26px]">{name}の有名な名言</h2>
          <ul className="mt-4 grid grid-cols-1 border-b border-line lg:mt-6 lg:grid-cols-2 lg:gap-x-16">
            {famousQuotes.map((fq, i) => (
              <li key={i} className="border-t border-line py-6 lg:py-8">
                <figure>
                  <blockquote className="sentence whitespace-pre-line text-[19px] font-bold leading-[1.75] lg:text-[22px]">
                    {fq.quote}
                  </blockquote>
                  <figcaption className="mt-3 text-[13px] text-mute">
                    {fq.source}
                    {fq.note && <span className="mt-1 block leading-[1.8]">{fq.note}</span>}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ひとふみの一文 */}
      <section className="mt-14 lg:mt-20">
        <div className="wrap">
          <h2 className="text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:text-[26px]">作品から選んだ一文</h2>
        </div>

        {/* Work filter chips */}
        {works.length > 1 && (
          <div className="hide-scrollbar mt-4 overflow-x-auto lg:mt-6">
            <div className="wrap flex w-max max-lg:min-w-full gap-2 lg:w-full lg:flex-wrap" role="group" aria-label="作品で絞り込む">
              <button type="button" className="chip" aria-pressed={!selectedWork} onClick={() => setSelectedWork(null)}>
                すべて
              </button>
              {works.map((w) => (
                <button
                  key={w.work_id}
                  type="button"
                  className="chip font-mincho"
                  aria-pressed={selectedWork === w.work_id}
                  onClick={() => setSelectedWork(selectedWork === w.work_id ? null : w.work_id)}
                >
                  {w.title}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="wrap">
          {selectedWork ? (
            <PunchlineGroup
              work={selected ?? filteredPunchlines[0]?.work}
              punchlines={filteredPunchlines}
              authorParam={authorParam}
            />
          ) : (
            punchlinesByWork.map(({ work, punchlines: wPunchlines }) => (
              <PunchlineGroup key={work.work_id} work={work} punchlines={wPunchlines} authorParam={authorParam} />
            ))
          )}
        </div>
      </section>

      {/* Works list */}
      <section className="wrap mt-16 lg:mt-24">
        <h2 className="text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:text-[26px]">{name}の作品</h2>
        <div className="mt-4 grid grid-cols-1 border-b border-line lg:mt-6 lg:grid-cols-2 lg:gap-x-16">
          {works.map((w) => (
            <WorkRow key={w.work_id} work={w} hideAuthor note={`名言${w.punchlines.length}選`} />
          ))}
        </div>
      </section>
    </div>
  );
}

/** 作品ごとの一文のまとまり: 作品名の見出し + 一文の行 */
function PunchlineGroup({
  work,
  punchlines,
  authorParam,
}: {
  work: WorkMeta | undefined;
  punchlines: (Punchline & { work: WorkMeta })[];
  authorParam: string;
}) {
  if (punchlines.length === 0) return null;
  return (
    <div className="mt-10 lg:mt-14">
      {work && (
        <p className="mb-1 flex items-baseline gap-2">
          <Link
            href={`/work/${work.work_id}`}
            className="font-mincho text-[17px] font-bold no-underline underline-offset-[5px] hover:underline lg:text-[19px]"
          >
            『{work.title}』
          </Link>
          <span className="text-[12px] text-mute">
            <span className="num">{punchlines.length}</span>選
          </span>
        </p>
      )}
      <div className="grid grid-cols-1 border-b border-line lg:grid-cols-2 lg:gap-x-16">
        {punchlines.map((pl) => (
          <SentenceItem key={pl.id} punchline={pl} size="sm" href={`/punchline/${pl.id}?author=${authorParam}`} />
        ))}
      </div>
    </div>
  );
}
