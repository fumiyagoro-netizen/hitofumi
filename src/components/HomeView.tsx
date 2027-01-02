"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { Genre, HomeData } from "@/types/content";
import FeedbackModal from "@/components/FeedbackModal";
import WorkRequestModal from "@/components/WorkRequestModal";
import AuthorImage from "@/components/AuthorImage";
import SiteHeader from "@/components/SiteHeader";
import SectionHead from "@/components/SectionHead";
import SentenceItem from "@/components/SentenceItem";
import WorkRow from "@/components/WorkRow";
import ThemeToggle from "@/components/ThemeToggle";
import Icon from "@/components/Icon";
import Link from "next/link";
import { dateSeed, seededShuffle } from "@/lib/shuffle";
import { keepForToday, wasShownToday } from "@/lib/todayPicks";
import { TIME_TABS, fillByAuthor, type TimeTabKey } from "@/lib/homePicks";
import { HAIKEI_HASH } from "@/lib/feed";
import { useFeed } from "@/lib/useFeed";
import { readingTimeText, sentenceSizeClass } from "@/lib/format";
import { splitPhraseUnits } from "@/lib/phrases";
import { useUserData } from "@/contexts/UserDataContext";
import { getContinueReading, getRecommendedOpenings, getRecommendedToday } from "@/lib/recommend";
import Onboarding from "@/components/Onboarding";
import Logo from "@/components/Logo";

const GENRES: Genre[] = ["小説", "童話", "エッセイ", "評論・思想", "詩・短歌・俳句", "戯曲"];

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 一文のタブの説明 */
const SHELF_NOTE: Record<string, string> = {
  today: "毎日入れ替わります",
  opening: "作品のいちばん最初の一文",
  ハッとする: "読んだ瞬間に目が止まる一文",
  考えたくなる: "読んだあとに考えが残る一文",
  クライマックス: "物語が大きく動く場面の一文",
};

/** 履歴のある人に合わせた一文を待つ時間。これを過ぎたら、その日の一文のままにする（出したあとで入れ替えない） */
const FEED_WAIT_MS = 2500;

function shelfLabel(title: string) {
  return title.replace(/の?ひとふみ$/, "");
}

export default function HomeView({ day, today, openings, shelves, newWorks, worksByTime, authors, genreCounts }: HomeData) {
  const { isLoaded, favorites, history, readWorks, readingProgress, getWorkProgress, syncReadingProgress } = useUserData();
  const [showFeedback, setShowFeedback] = useState(false);
  const [showWorkRequest, setShowWorkRequest] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [sentenceTab, setSentenceTab] = useState<string>("today");
  const [timeTab, setTimeTab] = useState<TimeTabKey>(TIME_TABS[0].key);
  // 一覧を切り替えたときだけ、ふっと入れ替える（読み込み時は動かさない）
  const [switched, setSwitched] = useState(false);
  const [todayLabel, setTodayLabel] = useState<string | null>(null);
  // 起動のときは、前に開いたときのトップが先に出る（public/sw.js。<html data-kept> が付く）。日が変わっていたら true
  const [isOldDay, setIsOldDay] = useState(false);

  useEffect(() => {
    if (isLoaded) syncReadingProgress();
  }, [isLoaded, syncReadingProgress]);

  // 日付はクライアントで（静的生成時の日付を出さない）
  useEffect(() => {
    const d = new Date();
    setTodayLabel(`${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()]}）`);
    setIsOldDay(document.documentElement.hasAttribute("data-kept") && day !== dateSeed());
  }, [day]);

  // 履歴・お気に入り・読みかけのある人には、全部の一文を読み込んでから、その人に合わせて選び直す。
  // はじめての人は、サーバーが選んだその日の一文をそのまま見る（全部の一文は読み込まない。前の日のトップが出たときだけ、選び直す）
  const hasTaste = favorites.length > 0 || history.length > 0;
  const needsFeed = isLoaded && (hasTaste || readingProgress.length > 0 || isOldDay);
  const { feed, failed } = useFeed(needsFeed, true);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (!needsFeed || feed) return;
    const timer = setTimeout(() => setTimedOut(true), FEED_WAIT_MS);
    return () => clearTimeout(timer);
  }, [needsFeed, feed]);
  const settled = isLoaded && (!needsFeed || feed !== null || failed || timedOut);
  const personalFeed = (hasTaste || isOldDay) && !timedOut ? feed : null;
  // 今日もう見た一文は、一字ずつの演出をせずに、すぐ出す（画面に使うのは settled のあと）
  const [seen] = useState(() => typeof window !== "undefined" && wasShownToday());

  // 続きを読む
  const continueReading = useMemo(() => {
    if (!feed) return [];
    const works = new Map(feed.map((item) => [item.work.work_id, item.work]));
    return getContinueReading(readingProgress, [...works.values()]);
  }, [readingProgress, feed]);

  // 今日の一文。足りない分は、その日の並びから足す。一度出したら、日が変わるまで入れ替えない
  const isNewcomer = isLoaded && !hasTaste && !isOldDay;
  const todayItems = useMemo(() => {
    if (isNewcomer) return keepForToday("today", today, () => today);
    if (!personalFeed) return today;
    const pool = personalFeed.filter((item) => item.punchline.position !== "冒頭");
    return keepForToday("today", pool, () => {
      const picked = getRecommendedToday(pool, favorites, history, readWorks, today.length);
      return fillByAuthor(picked, seededShuffle(pool, dateSeed()), today.length);
    });
  }, [isNewcomer, personalFeed, today, favorites, history, readWorks]);

  // 書きだしの一文
  const openingItems = useMemo(() => {
    if (isNewcomer) return keepForToday("openings", openings, () => openings);
    if (!personalFeed) return openings;
    const pool = personalFeed.filter((item) => item.punchline.id.endsWith("-opening"));
    return keepForToday("openings", pool, () => {
      const picked = hasTaste ? getRecommendedOpenings(pool, personalFeed, favorites, history, readWorks, openings.length) : [];
      return fillByAuthor(picked, seededShuffle(pool, dateSeed() + 7), openings.length);
    });
  }, [isNewcomer, hasTaste, personalFeed, openings, favorites, history, readWorks]);

  // ヒーローパンチライン
  const hero = todayItems[0];
  // 一字ずつ現れる演出のため、文節のまとまりごとに字を並べておく（まとまりの間だけで改行する）
  // まとまり → 離さない単位（句読点と直前の字など） → 字（i は一文の頭からの通し番号）
  const heroPhrases = (() => {
    if (!hero) return [];
    let n = 0;
    return splitPhraseUnits(hero.punchline.text).map((units) =>
      units.map((u) => Array.from(u).map((c) => ({ c, i: n++ }))),
    );
  })();
  // 一文の長さで字の大きさと行の長さを変える（短い一文ほど大きく、長い一文でも最初の画面に収める）
  const heroSize = hero ? sentenceSizeClass(hero.punchline.text, "hero") : "";

  const timeTabs = TIME_TABS.map((t, i) => ({ ...t, works: worksByTime[i] })).filter((t) => t.works.length > 0);
  const activeTimeTab = timeTabs.find((t) => t.key === timeTab) ?? timeTabs[0];

  // 一文のタブ
  const sentenceTabs = useMemo(() => {
    const tabs = [
      { key: "today", label: "今日", items: todayItems.slice(1) },
      { key: "opening", label: "書きだし", items: openingItems },
      ...shelves.map((s) => {
        const label = shelfLabel(s.title);
        return { key: label, label, items: s.items };
      }),
    ];
    return tabs.filter((t) => t.items.length > 0);
  }, [todayItems, openingItems, shelves]);

  const activeSentenceTab = sentenceTabs.find((t) => t.key === sentenceTab) ?? sentenceTabs[0];

  return (
    <div className="pb-nav">
      <SiteHeader
        right={
          <button type="button" onClick={() => setShowOnboarding(true)} className="btn btn-quiet btn-sm mr-1 !min-h-[34px] !px-3.5">
            ひとふみとは
          </button>
        }
      />

      <h1 className="sr-only">ひとふみ — 名作文学の一文から始まる読書</h1>

      {/* 今日の一文 */}
      {hero && (
        <section className="wrap pb-16 pt-8 lg:pb-28 lg:pt-20" aria-labelledby="today-heading">
          <p className="flex items-baseline gap-3 text-[13px] lg:text-[14px]">
            <span id="today-heading" className="font-bold">今日の一文</span>
            <span className="text-mute">{todayLabel}</span>
          </p>

          {/* 履歴のある人は、おすすめの一文が決まるまで出さない（入れ替わりを見せない）。CSS 側で3秒後には必ず出る */}
          <div key={hero.punchline.id} className={settled ? (seen ? "hero-shown hero-seen" : "hero-shown") : "hero-wait"}>
          <Link
            href={`/punchline/${hero.punchline.id}`}
            aria-label={`${hero.punchline.text}（${hero.work.author}『${hero.work.title}』）`}
            className="mt-6 block no-underline lg:mt-10"
          >
            <span
              aria-hidden
              className={`sentence sentence-display block whitespace-pre-line font-extrabold tracking-[0.01em] ${heroSize}`}
            >
              {heroPhrases.map((units, gi) => (
                <Fragment key={gi}>
                  {gi > 0 && <wbr />}
                  {units.map((chars) => {
                    const spans = chars.map(({ c, i }) => (
                      <span key={i} className="reveal-char" style={{ animationDelay: `${80 + i * 22}ms` }}>
                        {c}
                      </span>
                    ));
                    return chars.length > 1 ? (
                      <span key={chars[0].i} className="whitespace-nowrap">
                        {spans}
                      </span>
                    ) : (
                      spans
                    );
                  })}
                </Fragment>
              ))}
            </span>
          </Link>

          <p className="mt-6 text-[14px] lg:mt-10 lg:text-[16px]">
            <Link href={`/author/${encodeURIComponent(hero.work.author)}`} className="no-underline hover:underline underline-offset-4">
              {hero.work.author}
            </Link>
            <Link href={`/work/${hero.work.work_id}`} className="font-mincho font-bold no-underline hover:underline underline-offset-4">
              『{hero.work.title}』
            </Link>
          </p>

          <div className="mt-7 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3 lg:mt-10">
            <Link href={`/work/${hero.work.work_id}/read`} className="btn btn-solid !px-5">
              作品を読む
              <span className="num font-medium opacity-60">{readingTimeText(hero.work.reading_time_min)}</span>
            </Link>
            <Link href={`/punchline/${hero.punchline.id}#${HAIKEI_HASH}`} className="btn btn-line !px-5">
              意味と背景
            </Link>
          </div>
          </div>
        </section>
      )}

      {/* 新しく入った作品 */}
      {newWorks.length > 0 && (
        <section className="wrap pb-16 lg:pb-24" aria-labelledby="new-works-heading">
          <SectionHead
            title={<span id="new-works-heading">新しく入った作品</span>}
            link={{ href: "/works?sort=new", label: "新しい順に見る" }}
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
            {newWorks.map((w, i) => (
              // スマホは 4 作品、PC は 6 作品（2 列 × 3 行）
              <div key={w.work_id} className={i >= 4 ? "hidden lg:block" : undefined}>
                <WorkRow work={w} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 読みかけ */}
      {continueReading.length > 0 && (
        <section className="wrap pb-16 lg:pb-24">
          <SectionHead title="読みかけ" />
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-16">
            {continueReading.slice(0, 4).map((w) => {
              const prog = getWorkProgress(w.work_id);
              const ratio = prog
                ? prog.scrollRatio ?? (
                    prog.direction === "vertical" && prog.totalPages > 1
                      ? prog.page / (prog.totalPages - 1)
                      : 0
                  )
                : 0;
              return <WorkRow key={w.work_id} work={w} href={`/work/${w.work_id}/read`} progress={ratio} />;
            })}
          </div>
        </section>
      )}

      {/* 一文を選ぶ */}
      {activeSentenceTab && (
        <section className="pb-16 lg:pb-24">
          <div className="wrap">
            <SectionHead title="一文を選ぶ" link={{ href: "/openings", label: "すべての書きだし", prefetch: false }} />
          </div>
          <div className="hide-scrollbar overflow-x-auto">
            <div className="wrap flex w-max max-lg:min-w-full gap-2 lg:w-full" role="group" aria-label="一文の種類">
              {sentenceTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className="chip"
                  aria-pressed={t.key === activeSentenceTab.key}
                  onClick={() => { setSwitched(true); setSentenceTab(t.key); }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="wrap">
            <p className="mb-2 mt-4 text-[13px] text-mute">{SHELF_NOTE[activeSentenceTab.key]}</p>
            <div key={activeSentenceTab.key} className={`${switched ? "animate-fade-in " : ""}grid lg:grid-cols-2 lg:gap-x-16`}>
              {activeSentenceTab.items.map(({ punchline, work }) => (
                <SentenceItem key={punchline.id} punchline={punchline} work={work} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 読む時間で選ぶ */}
      {activeTimeTab && (
        <section className="pb-16 lg:pb-24">
          <div className="wrap">
            <SectionHead title="読む時間で選ぶ" link={{ href: "/works", label: "すべての作品" }} />
          </div>
          <div className="hide-scrollbar overflow-x-auto">
            {/* スマホでは6つを同じ幅で並べ、横に動かさずに全部見えるようにする */}
            <div className="wrap flex w-max max-lg:min-w-full gap-2 max-sm:w-full lg:w-full" role="group" aria-label="読む時間">
              {timeTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className="chip num justify-center max-sm:flex-1 max-sm:px-0!"
                  aria-label={t.name}
                  aria-pressed={t.key === activeTimeTab.key}
                  onClick={() => { setSwitched(true); setTimeTab(t.key); }}
                >
                  {t.key}
                </button>
              ))}
            </div>
          </div>
          <div className="wrap">
            <p className="mb-2 mt-4 text-[13px] text-mute">{activeTimeTab.note}</p>
            <div key={activeTimeTab.key} className={`${switched ? "animate-fade-in " : ""}grid lg:grid-cols-2 lg:gap-x-16`}>
              {activeTimeTab.works.map((w) => (
                <WorkRow key={w.work_id} work={w} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 作家 */}
      <section className="pb-16 lg:pb-24">
        <div className="wrap">
          <SectionHead title="作家から選ぶ" link={{ href: "/authors", label: "すべての作家" }} />
        </div>
        <div className="hide-scrollbar overflow-x-auto">
          <ul className="wrap flex w-max max-lg:min-w-full gap-5 lg:grid lg:w-full lg:grid-cols-8 lg:gap-x-6 lg:gap-y-10">
            {authors.map((a) => (
              <li key={a.name}>
                <Link
                  href={`/author/${encodeURIComponent(a.name)}`}
                  className="press group flex w-[84px] flex-col items-center gap-2.5 no-underline lg:w-full"
                >
                  <span className="block overflow-hidden rounded-full grayscale transition-[filter] duration-300 group-hover:grayscale-0">
                    <AuthorImage src={a.image} name={a.name} size={72} />
                  </span>
                  <span className="w-full truncate text-center font-mincho text-[14px] font-bold">{a.name}</span>
                  <span className="-mt-2 text-[12px] text-mute">
                    <span className="num">{a.count}</span>作品
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ジャンル */}
      <section className="wrap pb-20 lg:pb-28">
        <SectionHead title="ジャンルから選ぶ" link={{ href: "/genre", label: "ジャンル一覧" }} />
        <ul className="grid grid-cols-2 border-t border-line md:grid-cols-3 lg:grid-cols-6">
          {GENRES.map((g) => (
            <li key={g} className="border-b border-line">
              <Link
                href={`/genre/${encodeURIComponent(g)}`}
                className="press flex h-full flex-col gap-1 py-5 pr-4 no-underline hover:underline underline-offset-4"
              >
                <span className="text-[15px] font-bold">{g}</span>
                <span className="text-[12px] text-mute">
                  <span className="num">{genreCounts[g] ?? 0}</span>作品
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Footer */}
      <footer className="border-t border-line">
        <div className="wrap flex flex-col gap-8 py-12 lg:flex-row lg:items-end lg:justify-between lg:py-16">
          <div>
            <Logo className="h-[19px]" />
            <p className="mt-4 text-[13px] leading-[1.8] text-mute">
              名作の一文から、作品を読みはじめる。
              <br />
              作品はすべて青空文庫の公開テキストをもとにしています。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowFeedback(true)} className="btn btn-quiet btn-sm">
              ご意見・不具合の報告
            </button>
            <button type="button" onClick={() => setShowWorkRequest(true)} className="btn btn-quiet btn-sm">
              読みたい作品をリクエスト
            </button>
            <Link href="/stats" className="btn btn-quiet btn-sm">
              <Icon name="chart" size={16} />
              読書の記録
            </Link>
            <ThemeToggle withLabel />
          </div>
        </div>
      </footer>

      {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}

      {showWorkRequest && <WorkRequestModal onClose={() => setShowWorkRequest(false)} />}

      {showOnboarding && (
        <Onboarding onComplete={() => setShowOnboarding(false)} />
      )}
    </div>
  );
}
