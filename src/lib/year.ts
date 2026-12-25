import type { WorkMeta } from "@/types/content";

/**
 * year はふつう、その作品が世に出た年。
 * 本文が日本語訳で、year に訳の年を入れている作品（源氏物語・レオナルド・パスカル）は、
 * 「作者がその年に発表した」と書くと誤りになるので、言い方を分ける。
 */
const TRANSLATED: Record<string, string> = {
  leonardo:
    "レオナルド・ダ・ヴィンチ（1452〜1519年）が書き残したノートの言葉です。ひとふみの本文は、芥川龍之介が1914年ごろに訳したものをもとにしています。",
  pascal:
    "パスカル（1623〜1662年）が書き残したメモの言葉です。ひとふみの本文は、島崎藤村が訳し、1943年の岩波文庫『飯倉だより』に入ったものをもとにしています。",
};
const GENJI =
  "『源氏物語』は、千年ほど前の平安時代に紫式部が書いた物語です。ひとふみの本文は、与謝野晶子が1938年から1939年にかけて出した現代語訳をもとにしています。";

function translated(work: Pick<WorkMeta, "work_id">): string | undefined {
  return work.work_id.startsWith("genji_") ? GENJI : TRANSLATED[work.work_id];
}

/** 作品ページの数字の見出し */
export function yearLabel(work: Pick<WorkMeta, "work_id">): string {
  return translated(work) ? "訳の発表" : "発表";
}

/** 「いつ書かれた作品？」の答え */
export function yearAnswer(work: Pick<WorkMeta, "work_id" | "title" | "author" | "year" | "genre">): string {
  return translated(work) ?? `『${work.title}』は${work.author}が${work.year}年に発表した${work.genre}です。`;
}
