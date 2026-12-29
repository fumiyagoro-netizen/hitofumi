import famousQuotesData from "@/data/famous-quotes.json";

/** 出典の本文と字のとおりに確かめた言葉だけを載せる */
export interface FamousQuote {
  quote: string;
  source: string;
  /** 出典の下に出す断り書き。本人が書いた証拠がない、広まっている形と本文の字が違う、訳した人、など */
  note?: string;
}

/** 作品名ではない出典（『』を付けない） */
const NOT_TITLE = new Set(["遺言"]);

/** 出典を文の中に入れる形にする: 樹下の二人（智恵子抄）→「樹下の二人」（『智恵子抄』） */
function sourceText(source: string): string {
  if (NOT_TITLE.has(source)) return source;
  const m = source.match(/^(.+)（(.+)）$/);
  if (!m) return `『${source}』`;
  return m[2] === "序" ? `『${m[1]}』の序` : `「${m[1]}」（『${m[2]}』）`;
}

/** 「出典は？」への答え */
export function sourceAnswer(author: string, { source, note }: FamousQuote): string {
  if (source === "言い伝え") return `${author}の言葉として伝わっているものです。${note ?? ""}`;
  return `${author}の${sourceText(source)}にある言葉です。${note ?? ""}`;
}

const data = famousQuotesData as Record<string, FamousQuote[]>;

export function getFamousQuotes(authorName: string): FamousQuote[] {
  return data[authorName] ?? [];
}

export function getAllFamousQuoteAuthors(): string[] {
  return Object.keys(data);
}
