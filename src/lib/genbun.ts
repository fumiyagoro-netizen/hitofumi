/**
 * 本文が日本語訳の作品。
 * もとにした本文を「原文」と呼ぶと、作者が書いた文そのものだと読まれてしまうので、呼び方を分ける。
 */
const TRANSLATED = new Set([
  "aqseiden",
  "cha",
  "danjiki_geinin",
  "faust",
  "gaitou",
  "henshin",
  "hojoki_sato",
  "kawaii_onna",
  "kokyo",
  "kubikazari",
  "kuroneko",
  "kyojin",
  "leonardo",
  "match_uri",
  "miminashi_hoichi",
  "ningyo_hime",
  "pascal",
  "rinjikyuko",
  "sakura_no_sono",
  "shousat",
  "soutai",
  "tsumitobatsu",
  "usher",
  "walden",
  "yukionna",
]);

const isGenji = (workId: string) => workId.startsWith("genji_");

export function isTranslated(workId: string): boolean {
  return isGenji(workId) || TRANSLATED.has(workId);
}

/** もとにした本文の呼び方（見出し用） */
export function sourceName(workId: string): string {
  if (isGenji(workId)) return "与謝野晶子の訳文";
  return TRANSLATED.has(workId) ? "もとの訳文" : "原文";
}

/** もとにした本文の呼び方（読書画面の題に入れる、検索で探されやすいほう） */
export function sourceTitleName(workId: string): string {
  if (isGenji(workId)) return "与謝野晶子訳";
  return TRANSLATED.has(workId) ? "日本語訳" : "原文";
}

/** もとにした本文の呼び方（ボタンや題に入れる、短いほう） */
export function sourceShortName(workId: string): "原文" | "訳文" {
  return isTranslated(workId) ? "訳文" : "原文";
}
