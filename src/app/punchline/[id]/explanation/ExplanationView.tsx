"use client";

import Link from "next/link";
import type { Punchline, WorkMeta } from "@/types/content";
import DetailHeader from "@/components/DetailHeader";
import Breadcrumbs from "@/components/Breadcrumbs";
import SentenceItem from "@/components/SentenceItem";
import Phrases from "@/components/Phrases";
import { readingTimeText, sentenceSizeClass } from "@/lib/format";

interface Props {
  punchline: Punchline;
  work: WorkMeta;
  siblings: (Punchline & { work: WorkMeta })[];
  relatedByEmotion: (Punchline & { work: WorkMeta })[];
}

/** 一文の背景: 左に一文（大きく）、右に背景の文章。読み物として読みやすさを優先する */
export default function ExplanationView({ punchline: pl, work, siblings, relatedByEmotion }: Props) {
  const quoteSize = sentenceSizeClass(pl.text, "quote");

  return (
    <div className="min-h-dvh pb-[calc(56px+env(safe-area-inset-bottom,0px))] lg:pb-24">
      <DetailHeader backHref={`/punchline/${pl.id}`} />

      <div className="wrap pt-2 lg:pt-6">
        <Breadcrumbs
          items={[
            { label: "ホーム", href: "/" },
            { label: work.title, href: `/work/${work.work_id}` },
            { label: pl.text.slice(0, 12) + "…", href: `/punchline/${pl.id}` },
            { label: "意味と背景" },
          ]}
        />
      </div>

      <div className="wrap grid grid-cols-1 gap-12 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 lg:pt-14">
        {/* 左: 一文 */}
        <div className="lg:sticky lg:top-[calc(104px+var(--safe-top))] lg:self-start">
          <Link href={`/punchline/${pl.id}`} className="sentence-link block no-underline">
            <p className={`sentence sentence-display whitespace-pre-line font-extrabold ${quoteSize}`}>
              <span className="sentence-text">
                <Phrases text={pl.text} />
              </span>
            </p>
          </Link>
          <p className="mt-5 text-[14px] text-mute lg:text-[15px]">
            <Link
              href={`/author/${encodeURIComponent(work.author)}`}
              className="no-underline underline-offset-4 hover:text-ink hover:underline"
            >
              {work.author}
            </Link>
            <Link href={`/work/${work.work_id}`} className="font-mincho font-bold text-ink no-underline underline-offset-4 hover:underline">
              『{work.title}』
            </Link>
            {work.year ? <span className="num ml-2">{work.year}</span> : null}
          </p>
        </div>

        {/* 右: 背景の文章 */}
        <div>
          <article>
            <h1 className="text-[15px] font-black">一文の意味と背景</h1>
            <p className="mt-4 max-w-[38em] text-[16px] leading-[2.05] lg:text-[17px]">{pl.explanation}</p>

            {pl.hook && (
              <p className="sentence mt-10 max-w-[30em] border-t border-ink pt-5 text-[19px] font-bold leading-[1.75] lg:text-[22px]">
                {pl.hook}
              </p>
            )}
          </article>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href={`/work/${work.work_id}`} className="btn btn-solid sm:min-w-[200px]">
              あらすじを見る
            </Link>
            <Link href={`/work/${work.work_id}/read`} className="btn btn-line sm:min-w-[200px]">
              本文を読む
              <span className="num font-medium text-mute">{readingTimeText(work.reading_time_min)}</span>
            </Link>
          </div>

          {siblings.length > 0 && (
            <section className="mt-16 lg:mt-20">
              <h2 className="mb-2 text-[15px] font-black">
                『{work.title}』のほかの一文
                <span className="num ml-2 font-medium text-mute">{siblings.length}</span>
              </h2>
              <div>
                {siblings.map((sib) => (
                  <SentenceItem key={sib.id} punchline={sib} size="sm" />
                ))}
              </div>
            </section>
          )}

          {relatedByEmotion.length > 0 && (
            <section className="mt-14 lg:mt-16">
              <h2 className="mb-2 text-[15px] font-black">「{pl.emotion}」が響く一文</h2>
              <div>
                {relatedByEmotion.map((rel) => (
                  <SentenceItem key={rel.id} punchline={rel} work={rel.work} size="sm" />
                ))}
              </div>
            </section>
          )}

          <div className="mt-14 border-t border-line pt-8">
            <Link href="/" className="btn btn-quiet btn-sm">
              ホームへ
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
