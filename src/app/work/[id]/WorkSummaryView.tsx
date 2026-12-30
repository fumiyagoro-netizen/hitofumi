"use client";

import type { Punchline, WorkAnswers, WorkMeta, WorkGuideView, WorkOpening } from "@/types/content";
import DetailHeader from "@/components/DetailHeader";
import Breadcrumbs from "@/components/Breadcrumbs";
import SentenceItem from "@/components/SentenceItem";
import Icon from "@/components/Icon";
import Link from "next/link";
import { useUserData } from "@/contexts/UserDataContext";
import { useToast } from "@/components/Toast";
import Phrases from "@/components/Phrases";
import ShareButton from "@/components/ShareButton";
import { HAIKEI_HASH } from "@/lib/feed";
import { sourceName } from "@/lib/genbun";
import { leadOf, readingTime, readingTimeText, withoutSeriesName } from "@/lib/format";
import { yearLabel } from "@/lib/year";
import { shioriSnapshot, subscribeShiori, type Shiori } from "@/lib/storage";
import { useMemo, useSyncExternalStore } from "react";

/** 案内から飛んできたとき、上に貼りつく帯に見出しが隠れないようにする */
const ANCHOR = "scroll-mt-[calc(72px+var(--safe-top))] lg:scroll-mt-[calc(104px+var(--safe-top))]";

interface Props {
  work: WorkMeta;
  opening: WorkOpening | null;
  /** 本文を読んで書き足した読みどころ（ある作品だけ） */
  guide?: WorkGuideView;
  /** ひと言でいうとどんな話かと、よくある疑問への答え */
  answers?: WorkAnswers;
  /** 読みやすく直した一文の、もとの文（一文の id → もとの文） */
  originals: Record<string, string>;
}

export default function WorkSummaryView({ work, opening, guide, answers, originals }: Props) {
  const { getWorkProgress, isInBookshelf, toggleBookshelf } = useUserData();
  const toast = useToast();
  const inShelf = isInBookshelf(work.work_id);
  const progress = getWorkProgress(work.work_id);
  const progressRatio = progress
    ? progress.scrollRatio ??
      (progress.direction === "vertical" && progress.totalPages > 1 ? progress.page / (progress.totalPages - 1) : 0)
    : 0;
  const hasProgress = progressRatio > 0;
  // 栞（読む画面を離れたときに挟まった、読みかけの場所）
  // 読む画面を離れたときに保存されるので、保存のたびに読み直す
  const shioriRaw = useSyncExternalStore(subscribeShiori, shioriSnapshot, () => null);
  const shiori = useMemo<Shiori | null>(() => {
    try {
      return (JSON.parse(shioriRaw ?? "[]") as Shiori[]).find((s) => s.workId === work.work_id) ?? null;
    } catch {
      return null;
    }
  }, [shioriRaw, work.work_id]);
  const pct = Math.min(100, Math.round(progressRatio * 100));
  const time = readingTime(work.reading_time_min);

  const facts: { label: string; value: string; unit: string }[] = [
    { label: "読む時間", value: time.value, unit: time.unit },
    { label: "文字数", value: work.char_count.toLocaleString(), unit: "字" },
    ...(work.year ? [{ label: yearLabel(work), value: String(work.year), unit: "年" }] : []),
  ];

  // 書きだしと同じ文は、上の「書きだし」に出すので、一文の一覧には並べない
  const bare = (t?: string) => t?.replace(/\s/g, "");
  // 結末の出来事そのものを言う一文は、押すと開く「結末まで」の中に出す
  const inEnding = guide?.ending?.length ? (answers?.inEnding ?? []) : [];
  const endingSentences = work.punchlines.filter((pl) => inEnding.includes(pl.id));
  const sentences = work.punchlines.filter((pl) => bare(pl.text) !== bare(opening?.text) && !inEnding.includes(pl.id));
  const lastSentence = endingSentences.find((pl) => bare(answers?.last?.text)?.includes(bare(pl.text) ?? ""));
  const noteOf = (pl: Punchline) => withoutSeriesName(answers?.notes?.[pl.id] ?? leadOf(pl.explanation), work.title);

  // このページにあるもの（検索から来た人が、知りたい所へすぐ行けるように）
  const contents = [
    { id: "ketsumatsu", label: "結末", on: !!guide?.ending?.length },
    { id: "jinbutsu", label: "登場人物", on: !!guide?.characters?.length },
    { id: "kakidashi", label: "書きだし", on: !!opening },
    { id: "meigen", label: "名言", on: sentences.length > 0 },
    { id: "gimon", label: "よくある疑問", on: !!answers?.questions.length },
    { id: "yomidokoro", label: "読みどころ", on: !!guide },
    { id: "jidai", label: "時代と背景", on: !!guide },
  ].filter((c) => c.on);

  const readLabel = hasProgress ? "続きを読む" : "本文を読む";

  return (
    <div className="min-h-dvh pb-[calc(112px+env(safe-area-inset-bottom,0px))] lg:pb-24">
      <DetailHeader
        backHref="/"
        right={
          <>
            <button
              type="button"
              onClick={() => {
                toggleBookshelf(work.work_id);
                toast.show(inShelf ? "本棚から外しました" : "本棚に入れました");
              }}
              className={`btn btn-sm mr-1 !min-h-[36px] !px-3.5 ${inShelf ? "btn-solid" : "btn-quiet"}`}
              aria-pressed={inShelf}
            >
              <Icon name={inShelf ? "check" : "plus"} size={15} strokeWidth={2} />
              {inShelf ? "本棚にあります" : "本棚に入れる"}
            </button>
            <ShareButton
              title={`『${work.title}』${work.author}｜ひとふみ`}
              text={`${work.author}『${work.title}』\n${work.one_line}\n\n#ひとふみ #文学`}
            />
          </>
        }
      />

      <div className="wrap pt-2 lg:pt-6">
        <Breadcrumbs items={[{ label: "ホーム", href: "/" }, { label: "作品一覧", href: "/works" }, { label: work.title }]} />
      </div>

      <div className="wrap grid grid-cols-1 gap-12 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 lg:pt-14">
        {/* 左: 題名と基本情報 */}
        <div className="lg:sticky lg:top-[calc(104px+var(--safe-top))] lg:self-start">
          <p className="text-[13px] text-mute">
            <Link href={`/genre/${encodeURIComponent(work.genre)}`} className="no-underline underline-offset-4 hover:underline">
              {work.genre}
            </Link>
          </p>
          <h1 className="sentence sentence-display mt-3 text-[38px] font-extrabold leading-[1.3] md:text-[52px] lg:text-[60px] lg:leading-[1.22]">
            <Phrases text={work.title} />
          </h1>
          <p className="mt-4 text-[15px] lg:text-[17px]">
            <Link
              href={`/author/${encodeURIComponent(work.author)}`}
              className="font-bold underline decoration-line decoration-1 underline-offset-[6px] hover:decoration-ink"
            >
              {work.author}
            </Link>
          </p>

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

          {work.tags && work.tags.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {work.tags.map((t) => (
                <li key={t} className="rounded-full bg-surface px-3 py-1 text-[12px]">
                  {t}
                </li>
              ))}
            </ul>
          )}

          {contents.length > 1 && (
            <nav aria-label="このページにあるもの" className="mt-6 lg:mt-8">
              <ul className="flex flex-wrap gap-x-5 text-[13px]">
                {contents.map((c) => (
                  <li key={c.id}>
                    <a
                      href={`#${c.id}`}
                      className="block py-2 underline decoration-line decoration-1 underline-offset-[6px] hover:decoration-ink"
                    >
                      {c.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {/* 読む（デスクトップ） */}
          <div className="mt-10 hidden lg:block">
            {hasProgress && <ProgressLine pct={pct} />}
            <Link href={`/work/${work.work_id}/read`} className="btn btn-solid mt-4 w-full">
              {readLabel}
              <span className="num font-medium opacity-60">{readingTimeText(work.reading_time_min)}</span>
            </Link>
            {hasProgress && <ResumeLine workId={work.work_id} shiori={shiori} className="mt-3" />}
          </div>
        </div>

        {/* 右: あらすじと一文 */}
        <div>
          <section>
            <p className="sentence text-[21px] font-bold leading-[1.7] lg:text-[26px]">{work.one_line}</p>
            {work.partial && (
              <p className="mt-6 max-w-[38em] text-[14px] leading-[1.9] text-mute">
                本文は、{work.partial.until}を載せています。続きは
                <a href={work.partial.url} target="_blank" rel="noopener noreferrer" className="text-ink underline decoration-line underline-offset-[5px] hover:decoration-ink">
                  青空文庫
                </a>
                で読めます。
              </p>
            )}
            <h2 className="mt-10 text-[15px] font-black">あらすじ</h2>
            {answers && (
              <p className="mt-3 max-w-[36em] text-[16px] font-bold leading-[1.95] lg:text-[17px]">{answers.brief}</p>
            )}
            <div className={`${answers ? "mt-4" : "mt-3"} max-w-[38em] space-y-4 text-[15px] leading-[2.05] lg:text-[16px]`}>
              {work.summary.split(/\n+/).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>

          {guide?.ending && guide.ending.length > 0 && (
            <Ending
              ending={guide.ending}
              last={answers?.last}
              lastSentence={lastSentence && { id: lastSentence.id, note: noteOf(lastSentence) }}
              sentences={endingSentences
                .filter((pl) => pl !== lastSentence)
                .map((pl) => ({ id: pl.id, text: pl.text, original: originals[pl.id], note: noteOf(pl) }))}
              source={sourceName(work.work_id)}
            />
          )}

          {guide?.characters && guide.characters.length > 0 && <Characters characters={guide.characters} />}

          {opening && (
            <OpeningSection
              opening={{ ...opening, note: opening.note && withoutSeriesName(opening.note, work.title) }}
              source={sourceName(work.work_id)}
            />
          )}

          {sentences.length > 0 && (
            <section id="meigen" className={`mt-16 lg:mt-20 ${ANCHOR}`}>
              <h2 className="mb-3 text-[15px] font-black">
                名言・心に残る一文
                <span className="num ml-2 font-medium text-mute">{sentences.length}</span>
              </h2>
              {endingSentences.length > 0 && (
                <p className="mb-5 text-[13px] leading-[1.8] text-mute">
                  結末を明かす一文は、上の
                  <a href="#ketsumatsu" className="text-ink underline decoration-line underline-offset-[5px] hover:decoration-ink">
                    結末まで
                  </a>
                  の中にあります。
                </p>
              )}
              <div>
                {sentences.map((pl) => (
                  <SentenceItem
                    key={pl.id}
                    punchline={pl}
                    size="sm"
                    original={originals[pl.id]}
                    originalLabel={sourceName(work.work_id)}
                    note={noteOf(pl)}
                  />
                ))}
              </div>
            </section>
          )}

          {answers && answers.questions.length > 0 && <Questions questions={answers.questions} />}

          {guide && <GuideHighlights guide={guide} />}

          {guide && <GuideContext guide={guide} />}
        </div>
      </div>

      {/* 読む（モバイル: 画面下に固定） */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ground lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="wrap py-3">
          {hasProgress && <ProgressLine pct={pct} />}
          <Link href={`/work/${work.work_id}/read`} className={`btn btn-solid w-full ${hasProgress ? "mt-2.5" : ""}`}>
            {readLabel}
            <span className="num font-medium opacity-60">{readingTimeText(work.reading_time_min)}</span>
          </Link>
          {hasProgress && <ResumeLine workId={work.work_id} shiori={shiori} className="mt-2" />}
        </div>
      </div>
    </div>
  );
}

/** 書きだし: 最初の一文と原文。押すと、書きだしのページで意味の板が開く */
function OpeningSection({ opening, source }: { opening: WorkOpening; source: string }) {
  return (
    <section id="kakidashi" className={`mt-14 lg:mt-16 ${ANCHOR}`}>
      <h2 className="text-[15px] font-black">書きだし</h2>
      <Link href={`/punchline/${opening.id}#${HAIKEI_HASH}`} className="sentence-link group mt-4 block max-w-[34em] no-underline">
        <p className="sentence sentence-display text-[19px] font-bold leading-[1.75] lg:text-[22px]">
          <span className="sentence-text">
            <Phrases text={opening.text} />
          </span>
        </p>
        {opening.original && (
          <p className="mt-4 text-[14px] leading-[1.95] text-mute">
            <span className="mr-2.5 text-[12px]">{source}</span>
            <span className="font-mincho">{opening.original}</span>
          </p>
        )}
        {opening.note && <p className="mt-3 text-[14px] leading-[1.95]">{opening.note}</p>}
        <p className="mt-3 flex items-center gap-0.5 text-[13px] font-bold">
          この書きだしをくわしく
          <Icon name="chevron-right" size={15} strokeWidth={2} />
        </p>
      </Link>
    </section>
  );
}

/** 結末まで。ネタバレなので閉じておく。詩や評論など、結末のない作品では出さない */
function Ending({
  ending,
  last,
  lastSentence,
  sentences,
  source,
}: {
  ending: string[];
  last?: WorkAnswers["last"];
  /** 最後の一文（の中の文）が、一文のページも持っているとき */
  lastSentence?: { id: string; note: string };
  /** 結末の出来事そのものを言う一文 */
  sentences: { id: string; text: string; original?: string; note: string }[];
  source: string;
}) {
  return (
    <section id="ketsumatsu" className={`mt-10 lg:mt-12 ${ANCHOR}`}>
      <details className="group max-w-[40em]">
        <summary className="flex cursor-pointer list-none items-center gap-3 border-y border-line py-4 [&::-webkit-details-marker]:hidden">
          <h2 className="text-[15px] font-black">結末まで</h2>
          <span className="text-[12px] text-mute">物語の終わりまで書いています</span>
          <span className="ml-auto flex items-center gap-1 text-[13px] font-bold">
            <span className="group-open:hidden">開く</span>
            <span className="hidden group-open:inline">閉じる</span>
            <Icon name="chevron-right" size={15} strokeWidth={2} className="transition-transform group-open:rotate-90" />
          </span>
        </summary>
        <div className="pt-4">
          {ending.map((p, i) => (
            <p key={i} className="mt-3 text-[15px] leading-[2.05] first:mt-0 lg:text-[16px]">
              {p}
            </p>
          ))}
          {last && (
            <div className="mt-7 max-w-[34em]">
              <h3 className="text-[13px] font-bold">最後の一文</h3>
              <p className="sentence mt-2 text-[17px] font-bold leading-[1.85]">
                <Phrases text={last.text} />
              </p>
              {last.original && (
                <p className="mt-3 text-[13px] leading-[1.9] text-mute lg:text-[14px]">
                  <span className="mr-2 text-[11px]">{source}</span>
                  <span className="font-mincho">{last.original}</span>
                </p>
              )}
              {lastSentence && (
                <>
                  <p className="mt-3 text-[13px] leading-[1.6] text-mute">{lastSentence.note}</p>
                  <Link
                    href={`/punchline/${lastSentence.id}`}
                    className="mt-1 inline-flex items-center gap-0.5 py-2 text-[13px] font-bold no-underline underline-offset-4 hover:underline"
                  >
                    この一文をくわしく
                    <Icon name="chevron-right" size={15} strokeWidth={2} />
                  </Link>
                </>
              )}
            </div>
          )}
          {sentences.length > 0 && (
            <div className="mt-8">
              <h3 className="mb-3 text-[13px] font-bold">結末の名言</h3>
              {sentences.map((s) => (
                <SentenceItem key={s.id} punchline={s} size="sm" original={s.original} originalLabel={source} note={s.note} />
              ))}
            </div>
          )}
        </div>
      </details>
    </section>
  );
}

/** 主な登場人物 */
function Characters({ characters }: { characters: NonNullable<WorkGuideView["characters"]> }) {
  return (
    <section id="jinbutsu" className={`mt-14 lg:mt-16 ${ANCHOR}`}>
      <h2 className="text-[15px] font-black">主な登場人物</h2>
      <dl className="mt-3 max-w-[40em] border-t border-line">
        {characters.map((c) => (
          <div key={c.name} className="grid grid-cols-1 gap-1 border-b border-line py-3.5 sm:grid-cols-[9.5em_minmax(0,1fr)] sm:gap-5">
            <dt className="text-[14px] font-bold leading-[1.9]">{c.name}</dt>
            <dd className="text-[14px] leading-[1.95]">{c.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** 読みどころ */
function GuideHighlights({ guide }: { guide: WorkGuideView }) {
  return (
    <section id="yomidokoro" className={`mt-16 lg:mt-20 ${ANCHOR}`}>
      <h2 className="text-[15px] font-black">読みどころ</h2>
      <div className="mt-4 max-w-[38em] space-y-6">
        {guide.highlights.map((h) => (
          <div key={h.title}>
            <h3 className="text-[15px] font-bold lg:text-[16px]">{h.title}</h3>
            <p className="mt-1.5 text-[15px] leading-[2.05] lg:text-[16px]">{h.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** よくある疑問と答え。結末にふれる答えは、押すまで見せない */
function Questions({ questions }: { questions: WorkAnswers["questions"] }) {
  return (
    <section id="gimon" className={`mt-16 lg:mt-20 ${ANCHOR}`}>
      <h2 className="text-[15px] font-black">よくある疑問</h2>
      <div className="mt-3 max-w-[40em] border-t border-line">
        {questions.map(({ q, a, spoiler }) =>
          spoiler ? (
            <details key={q} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center gap-3 py-5 [&::-webkit-details-marker]:hidden">
                <h3 className="text-[15px] font-bold leading-[1.7] lg:text-[16px]">{q}</h3>
                <span className="ml-auto flex shrink-0 items-center gap-1 text-[12px] text-mute">
                  <span className="group-open:hidden">結末にふれます</span>
                  <Icon name="chevron-right" size={15} strokeWidth={2} className="text-ink transition-transform group-open:rotate-90" />
                </span>
              </summary>
              <p className="pb-5 text-[15px] leading-[2.05] lg:text-[16px]">{a}</p>
            </details>
          ) : (
            <div key={q} className="border-b border-line py-5">
              <h3 className="text-[15px] font-bold leading-[1.7] lg:text-[16px]">{q}</h3>
              <p className="mt-2 text-[15px] leading-[2.05] lg:text-[16px]">{a}</p>
            </div>
          ),
        )}
      </div>
    </section>
  );
}

/** 書かれた時代と背景、あわせて読みたい作品 */
function GuideContext({ guide }: { guide: WorkGuideView }) {
  return (
    <>
      <section id="jidai" className={`mt-16 lg:mt-20 ${ANCHOR}`}>
        <h2 className="text-[15px] font-black">書かれた時代と背景</h2>
        <div className="mt-3 max-w-[38em]">
          {guide.background.map((p, i) => (
            <p key={i} className="mt-3 text-[15px] leading-[2.05] first:mt-0 lg:text-[16px]">
              {p}
            </p>
          ))}
        </div>
      </section>

      {guide.related.length > 0 && (
        <section className="mt-16 lg:mt-20">
          <h2 className="text-[15px] font-black">あわせて読みたい</h2>
          <ul className="mt-3 max-w-[40em] border-t border-line">
            {guide.related.map((r) => (
              <li key={r.work_id} className="border-b border-line">
                <Link href={`/work/${r.work_id}`} className="group/rel block py-4 no-underline">
                  <p className="flex items-baseline gap-2">
                    <span className="text-[16px] font-bold underline-offset-4 group-hover/rel:underline">{r.title}</span>
                    <span className="text-[13px] text-mute">{r.author}</span>
                    <span className="num ml-auto shrink-0 text-[12px] text-mute">{readingTimeText(r.reading_time_min)}</span>
                  </p>
                  <p className="mt-1.5 text-[14px] leading-[1.9] text-mute">{r.reason}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** 続きを読むの下: 栞の挟まった行の書き出しと、はじめから読む */
function ResumeLine({ workId, shiori, className = "" }: { workId: string; shiori: Shiori | null; className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-[12px] ${className}`}>
      {shiori?.excerpt ? (
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-mute">
          <span aria-hidden className="shiori-mini" />
          <span className="sr-only">栞を挟んだところ:</span>
          <span className="truncate font-mincho">{shiori.lead || shiori.excerpt}</span>
        </p>
      ) : (
        <span className="flex-1" />
      )}
      <Link
        href={`/work/${workId}/read?from=start`}
        className="shrink-0 py-1 font-bold underline decoration-line decoration-1 underline-offset-4 hover:decoration-ink"
      >
        はじめから読む
      </Link>
    </div>
  );
}

function ProgressLine({ pct }: { pct: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="shrink-0 text-[12px] text-mute">読んだところ</span>
      <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <span className="num shrink-0 text-[12px] text-mute">{pct}%</span>
    </div>
  );
}
