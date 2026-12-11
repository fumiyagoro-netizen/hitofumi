"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { WorkMeta, Punchline, AuthorInfo, Genre } from "@/types/content";
import type { AutoShelf } from "@/types/content";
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
import { dateSeed, seededShuffle, randomShuffle } from "@/lib/shuffle";
import { readingTimeText, sentenceSizeClass } from "@/lib/format";
import { splitPhraseUnits } from "@/lib/phrases";
import { useUserData } from "@/contexts/UserDataContext";
import { getContinueReading, getRecommendedOpenings, getRecommendedToday } from "@/lib/recommend";
import Onboarding from "@/components/Onboarding";
import Logo from "@/components/Logo";

/** セクション内で著者が重複しないようにフィルタする */
function uniqueByAuthor<T extends { work: { author: string } }>(items: T[], limit: number): T[] {
  const result: T[] = [];
  const usedAuthors = new Set<string>();
  for (const item of items) {
    if (usedAuthors.has(item.work.author)) continue;
    usedAuthors.add(item.work.author);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

interface AuthorGroup {
  name: string;
  info: AuthorInfo | undefined;
  works: WorkMeta[];
}

interface Props {
  shelves: AutoShelf[];
  works: WorkMeta[];
  allPunchlines: (Punchline & { work: WorkMeta })[];
  authors: AuthorGroup[];
  openings: (Punchline & { work: WorkMeta })[];
  defaultToday: (Punchline & { work: WorkMeta })[];
  defaultOpenings: (Punchline & { work: WorkMeta })[];
}

type PL = Punchline & { work: WorkMeta };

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

/** 読む時間の区切り。作品の行に出る読む時間（分）で分ける。max までが入る */
const TIME_TABS = [
  { key: "5", value: "5", unit: "分", max: 6, note: "5分ほどで読み終える短い作品" },
  { key: "20", value: "20", unit: "分", max: 20, note: "20分までで読める短編" },
  { key: "40", value: "40", unit: "分", max: 40, note: "20〜40分で読める作品" },
  { key: "60", value: "60", unit: "分", max: 60, note: "40分〜1時間で読める作品" },
  { key: "60+", value: "60", unit: "分以上", max: Infinity, note: "1時間以上かけて読む長い作品" },
] as const;
type TimeTabKey = (typeof TIME_TABS)[number]["key"];

/** トップに出す新しい作品の数 */
const NEW_WORKS_COUNT = 6;

function shelfLabel(title: string) {
  return title.replace(/の?ひとふみ$/, "");
}

export default function HomeView({ shelves, works, allPunchlines, authors, openings, defaultToday, defaultOpenings }: Props) {
  const { isLoaded, favorites, history, readWorks, readingProgress, getWorkProgress, syncReadingProgress } = useUserData();
  const [showFeedback, setShowFeedback] = useState(false);
  const [showWorkRequest, setShowWorkRequest] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [sentenceTab, setSentenceTab] = useState<string>("today");
  const [timeTab, setTimeTab] = useState<TimeTabKey>(TIME_TABS[0].key);
  // 一覧を切り替えたときだけ、ふっと入れ替える（読み込み時は動かさない）
  const [switched, setSwitched] = useState(false);
  const [todayLabel, setTodayLabel] = useState<string | null>(null);

  useEffect(() => {
    if (isLoaded) syncReadingProgress();
  }, [isLoaded, syncReadingProgress]);

  // 日付はクライアントで（静的生成時の日付を出さない）
  useEffect(() => {
    const d = new Date();
    setTodayLabel(`${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()]}）`);
  }, []);

  // クライアント側の当日seed（mountedがtrueになってから使う）
  const clientSeed = useMemo(() => dateSeed(), []);

  // 冒頭以外のパンチライン（メモ化）
  const nonOpeningPunchlines = useMemo(
    () => allPunchlines.filter(pl => pl.position !== "冒頭"),
    [allPunchlines],
  );

  // 続きを読む
  const continueReading = useMemo(
    () => getContinueReading(readingProgress, works),
    [readingProgress, works],
  );

  // 今日のひとふみ（localStorage読込完了後にクライアントseedで再計算 — SSGキャッシュの日付に依存しない）
  const todayPunchlines = useMemo(() => {
    const TARGET = 9;
    if (!isLoaded) return defaultToday; // SSR/ハイドレーション中・データ未読込時はサーバー値をそのまま使用

    // レコメンド結果を取得（著者重複なし）
    let result: typeof nonOpeningPunchlines = [];
    if (favorites.length > 0 || history.length > 0) {
      result = getRecommendedToday(nonOpeningPunchlines, favorites, history, readWorks, TARGET);
    }

    // レコメンドが不足した場合、日替わりシャッフルから補充
    if (result.length < TARGET) {
      const usedAuthors = new Set(result.map(pl => pl.work.author));
      const usedWorks = new Set(result.map(pl => pl.work.work_id));
      const shuffled = seededShuffle(nonOpeningPunchlines, clientSeed);
      for (const pl of shuffled) {
        if (usedAuthors.has(pl.work.author)) continue;
        if (usedWorks.has(pl.work.work_id)) continue;
        usedAuthors.add(pl.work.author);
        usedWorks.add(pl.work.work_id);
        result.push(pl);
        if (result.length >= TARGET) break;
      }
    }
    return result;
  }, [isLoaded, clientSeed, defaultToday, favorites, history, readWorks, nonOpeningPunchlines]);

  // ヒーローパンチライン
  const hero = todayPunchlines[0];
  // 一字ずつ現れる演出のため、文節のまとまりごとに字を並べておく（まとまりの間だけで改行する）
  // まとまり → 離さない単位（句読点と直前の字など） → 字（i は一文の頭からの通し番号）
  const heroPhrases = (() => {
    if (!hero) return [];
    let n = 0;
    return splitPhraseUnits(hero.text).map((units) =>
      units.map((u) => Array.from(u).map((c) => ({ c, i: n++ }))),
    );
  })();
  // 一文の長さで字の大きさと行の長さを変える（短い一文ほど大きく、長い一文でも最初の画面に収める）
  const heroSize = hero ? sentenceSizeClass(hero.text, "hero") : "";

  // 書きだしのひとふみ（localStorage読込完了後にクライアントseedで再計算）
  const recommendedOpenings = useMemo(() => {
    const TARGET = 8;
    if (!isLoaded) return defaultOpenings; // SSR/ハイドレーション中・データ未読込時はサーバー値

    // レコメンド結果を取得（著者重複なし）
    let result: typeof openings = [];
    if (favorites.length > 0 || history.length > 0) {
      result = getRecommendedOpenings(openings, allPunchlines, favorites, history, readWorks, TARGET);
    }

    // レコメンドが不足した場合、日替わりシャッフルから補充
    if (result.length < TARGET) {
      const usedAuthors = new Set(result.map(pl => pl.work.author));
      const shuffled = seededShuffle(openings, clientSeed + 7);
      for (const pl of shuffled) {
        if (usedAuthors.has(pl.work.author)) continue;
        usedAuthors.add(pl.work.author);
        result.push(pl);
        if (result.length >= TARGET) break;
      }
    }
    return result;
  }, [isLoaded, clientSeed, defaultOpenings, openings, allPunchlines, favorites, history, readWorks]);

  // 読む時間ごとの作品（日替わりシャッフル、著者重複なし）
  const worksByTime = useMemo(() => {
    const groups = new Map<TimeTabKey, WorkMeta[]>();
    TIME_TABS.forEach((tab, i) => {
      const min = i === 0 ? 0 : TIME_TABS[i - 1].max;
      const inRange = works.filter((w) => w.reading_time_min > min && w.reading_time_min <= tab.max);
      const result: WorkMeta[] = [];
      const usedAuthors = new Set<string>();
      for (const w of seededShuffle(inRange, clientSeed + 41 + i * 12)) {
        if (usedAuthors.has(w.author)) continue;
        usedAuthors.add(w.author);
        result.push(w);
      }
      groups.set(tab.key, result);
    });
    return groups;
  }, [works, clientSeed]);
  const timeTabs = TIME_TABS.filter((t) => (worksByTime.get(t.key)?.length ?? 0) > 0);
  const activeTimeTab = timeTabs.find((t) => t.key === timeTab) ?? timeTabs[0];

  // ハッとする・考えたくなる・クライマックスの3棚（毎回ランダム）
  const randomizedShelves = useMemo(() => {
    return shelves.slice(1).map((shelf) => ({
      ...shelf,
      punchlines: uniqueByAuthor(randomShuffle(shelf.punchlines), 8),
    }));
  }, [shelves]);

  // 新しく入った作品（作品一覧のうしろほど新しい）
  const newWorks = useMemo(() => works.slice(-NEW_WORKS_COUNT).reverse(), [works]);

  // 作者リスト（日替わりシャッフル）
  const shuffledAuthors = useMemo(
    () => seededShuffle(authors, clientSeed + 31),
    [authors, clientSeed],
  );

  // ジャンルごとの作品数
  const genreCounts = useMemo(() => {
    const m = new Map<Genre, number>();
    for (const w of works) m.set(w.genre, (m.get(w.genre) ?? 0) + 1);
    return m;
  }, [works]);

  // 一文のタブ
  const sentenceTabs = useMemo(() => {
    const tabs: { key: string; label: string; items: PL[] }[] = [
      { key: "today", label: "今日", items: todayPunchlines.slice(1, 9) },
      { key: "opening", label: "書きだし", items: recommendedOpenings },
      ...randomizedShelves.map((s) => {
        const label = shelfLabel(s.title);
        return { key: label, label, items: s.punchlines };
      }),
    ];
    return tabs.filter((t) => t.items.length > 0);
  }, [todayPunchlines, recommendedOpenings, randomizedShelves]);

  const activeSentenceTab = sentenceTabs.find((t) => t.key === sentenceTab) ?? sentenceTabs[0];
  const timeWorks = activeTimeTab ? (worksByTime.get(activeTimeTab.key) ?? []).slice(0, 8) : [];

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
          <div key={hero.id} className={isLoaded ? "hero-shown" : "hero-wait"}>
          <Link
            href={`/punchline/${hero.id}`}
            aria-label={`${hero.text}（${hero.work.author}『${hero.work.title}』）`}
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
            <Link
              href={hero.position !== "冒頭" ? `/punchline/${hero.id}/explanation` : `/work/${hero.work.work_id}`}
              className="btn btn-line !px-5"
            >
              {hero.position !== "冒頭" ? "一文の背景" : "あらすじ"}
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
          <div className="grid lg:grid-cols-2 lg:gap-x-16">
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
          <div className="grid lg:grid-cols-2 lg:gap-x-16">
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
            <SectionHead title="一文を選ぶ" />
          </div>
          <div className="hide-scrollbar overflow-x-auto">
            <div className="wrap flex w-max gap-2 lg:w-full" role="group" aria-label="一文の種類">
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
              {activeSentenceTab.items.slice(0, 8).map((pl) => (
                <SentenceItem key={pl.id} punchline={pl} work={pl.work} />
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
            <div className="wrap flex w-max gap-2 lg:w-full" role="group" aria-label="読む時間">
              {timeTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className="chip"
                  aria-pressed={t.key === activeTimeTab.key}
                  onClick={() => { setSwitched(true); setTimeTab(t.key); }}
                >
                  <span className="num mr-0.5">{t.value}</span>
                  {t.unit}
                </button>
              ))}
            </div>
          </div>
          <div className="wrap">
            <p className="mb-2 mt-4 text-[13px] text-mute">{activeTimeTab.note}</p>
            <div key={activeTimeTab.key} className={`${switched ? "animate-fade-in " : ""}grid lg:grid-cols-2 lg:gap-x-16`}>
              {timeWorks.map((w) => (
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
          <ul className="wrap flex w-max gap-5 lg:grid lg:w-full lg:grid-cols-8 lg:gap-x-6 lg:gap-y-10">
            {shuffledAuthors.slice(0, 16).map((group) => (
              <li key={group.name}>
                <Link
                  href={`/author/${encodeURIComponent(group.name)}`}
                  className="press group flex w-[84px] flex-col items-center gap-2.5 no-underline lg:w-full"
                >
                  <span className="block overflow-hidden rounded-full grayscale transition-[filter] duration-300 group-hover:grayscale-0">
                    <AuthorImage src={group.info?.image} name={group.name} size={72} />
                  </span>
                  <span className="w-full truncate text-center font-mincho text-[14px] font-bold">{group.name}</span>
                  <span className="-mt-2 text-[12px] text-mute">
                    <span className="num">{group.works.length}</span>作品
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
                  <span className="num">{genreCounts.get(g) ?? 0}</span>作品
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
