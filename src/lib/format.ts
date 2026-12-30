import { splitPhrases } from "@/lib/phrases";

/** 読む時間の表示（60分以上は時間で） */
export function readingTime(min: number): { value: string; unit: string } {
  if (min < 60) return { value: String(Math.max(1, min)), unit: "分" };
  const h = Math.round(min / 6) / 10;
  return { value: Number.isInteger(h) ? String(h) : h.toFixed(1), unit: "時間" };
}

export function readingTimeText(min: number): string {
  const t = readingTime(min);
  return `${t.value}${t.unit}`;
}

/** スマホ（幅375px）で一文に使える横幅。左右の余白20pxずつを引いた値 */
const MOBILE_TEXT_WIDTH = 335;

/** 各段階のスマホでの字の大きさ（px）。下の表の text-[..px] と揃える */
const MOBILE_SIZES = {
  hero: [36, 32, 28, 25],
  feed: [34, 30, 26, 23],
  quote: [30, 26, 23, 21],
} as const;

const SIZE_TABLE = {
  hero: [
    "max-w-[12em] text-[36px] leading-[1.5] md:text-[56px] lg:text-[76px] lg:leading-[1.4] xl:text-[84px]",
    "max-w-[15em] text-[32px] leading-[1.55] md:text-[48px] lg:text-[62px] lg:leading-[1.42] xl:text-[68px]",
    "max-w-[19em] text-[28px] leading-[1.6] md:text-[40px] lg:text-[50px] lg:leading-[1.45] xl:text-[54px]",
    "max-w-[19em] text-[25px] leading-[1.62] md:text-[40px] lg:text-[50px] lg:leading-[1.45] xl:text-[54px]",
  ],
  feed: [
    "max-w-[12em] text-[34px] leading-[1.52] md:text-[52px] lg:text-[68px] lg:leading-[1.4]",
    "max-w-[15em] text-[30px] leading-[1.58] md:text-[44px] lg:text-[58px] lg:leading-[1.45]",
    "max-w-[19em] text-[26px] leading-[1.62] md:text-[38px] lg:text-[48px] lg:leading-[1.5]",
    "max-w-[19em] text-[23px] leading-[1.65] md:text-[38px] lg:text-[48px] lg:leading-[1.5]",
  ],
  quote: [
    "text-[30px] leading-[1.55] md:text-[40px] lg:text-[44px] lg:leading-[1.5]",
    "text-[26px] leading-[1.6] md:text-[34px] lg:text-[38px] lg:leading-[1.55]",
    "text-[23px] leading-[1.65] md:text-[30px] lg:text-[32px] lg:leading-[1.6]",
    "text-[21px] leading-[1.7] md:text-[30px] lg:text-[32px] lg:leading-[1.6]",
  ],
} as const;

/** 60字を超える書きだしの一文。背の低いパソコンの画面でも、上下が切れない大きさにする */
const LONG_FEED = "max-w-[22em] text-[23px] leading-[1.65] md:text-[34px] lg:text-[40px] lg:leading-[1.5]";
/** 90字を超える書きだしの一文（『外科室』など、最初の一文がとても長いもの） */
const VERY_LONG_FEED = "max-w-[25em] text-[20px] leading-[1.65] md:text-[30px] lg:text-[34px] lg:leading-[1.5]";

/**
 * 大きく見せる一文の字の大きさ（Tailwind のクラス）。一文は10〜60字（中央値28字）、書きだしの一文は120字ほどまで。
 * 短い一文ほど大きく、長い一文でも最初の画面に収まるよう段階を分ける。
 * さらに、いちばん長い文節がスマホの1行に収まらない大きさなら、収まる段階まで小さくする
 * （単語の途中で改行させないため）。小さくしても収まらないときは、長さで決めた大きさのままにする。
 * - hero: トップの「今日の一文」
 * - feed: 一文ページ（縦にめくる画面）
 * - quote: 一文の背景ページの見出し
 */
export function sentenceSizeClass(text: string, where: "hero" | "feed" | "quote"): string {
  const len = Array.from(text).length;
  if (where === "feed" && len > 60) return len > 90 ? VERY_LONG_FEED : LONG_FEED;
  const lengthTier = len <= 20 ? 0 : len <= 36 ? 1 : 2;
  const longest = Math.max(0, ...splitPhrases(text).map((p) => Array.from(p.trim()).length));
  const fitTier = MOBILE_SIZES[where].findIndex((px) => Math.floor(MOBILE_TEXT_WIDTH / px) >= longest);
  const tier = fitTier < 0 ? lengthTier : Math.max(lengthTier, fitTier);
  return SIZE_TABLE[where][tier];
}

/**
 * 解説の初めの文（だれの、どんな場面の言葉か）。作品ページの一文の下に出す。
 * 短いときは次の文まで。かっこやかぎの中の「。」では切らない。
 * 次の文が「けれど」などで始まるときは、意味が逆になるので、そこまで入れる
 */
export function leadOf(explanation: string): string {
  let depth = 0;
  let lead = "";
  for (const c of explanation) {
    lead += c;
    if ("「『（".includes(c)) depth++;
    else if ("」』）".includes(c)) depth = Math.max(0, depth - 1);
    else if (c === "。" && depth === 0 && lead.length >= 50 && !TURN.test(explanation.slice(lead.length))) break;
  }
  return lead;
}

/**
 * 「源氏物語（05 若紫）」のような帖のページでは、説明の頭の「『源氏物語』の」を省く。
 * 同じ言葉が名言の数だけ並ぶため。一文だけのページでは作品名が要るので、省かない
 */
export function withoutSeriesName(note: string, title: string): string {
  const series = title.match(/^(.+?)（\d+ /)?.[1];
  if (!series) return note;
  for (const head of [`『${series}』の`, `『${series}』で、`]) if (note.startsWith(head)) return note.slice(head.length);
  return note;
}

/** 前の文をひっくり返す言葉 */
const TURN = /^(けれど|しかし|ところが|だが|でも|ただ、|ただし|それでも|とはいえ|なのに|それなのに|かといって)/;
