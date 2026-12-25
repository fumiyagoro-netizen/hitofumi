/**
 * 段落の頭の字下げ。
 *
 * 本文のもとは、段落の頭に全角のあきがある作品と、取り込んだときに落ちた作品と、章の途中で混ざる作品がある。
 * 本文の字を足すと、栞や付箋の覚えている位置がずれるので、字はそのままにして、画面に出すときにそろえる。
 */

/** 行の頭の形が中身の作品（改行や下げ方をそのまま見せる） */
const VERSE_GENRES = new Set(["詩・短歌・俳句", "戯曲"]);
/** 会話・引用・見出しの印で始まる行は下げない */
const OPENING = /^[「『（(〔［[【〈《"“”''―—…‥─・※○●◎◇◆□■△▲▽▼☆★＊*#＃]/;
const SENTENCE_END = /[。．！？!?…―—─、，：:」』）)]$/;
const KANA = /[ぁ-んァ-ヶ]/;
const QUOTE_LINE = /^[\s　]*[「『（]/;
/** 「……」の次の行の「と言った。」のように、会話から続いている行 */
const AFTER_QUOTE =
  /^(?:と(?!ころ|き|うとう|もかく|もあれ|もに|もだち|にかく|ても|つぜん|つじょ|たん|ある|なり|おり|おく|んで|んだ|っくに|りわけ|りあえず|どの|ら|かく|すれば|はい)|って)/;

/** 作品ごとの下げ方 */
export interface IndentRule {
  /** 行の頭の形をそのまま見せる（詩・戯曲） */
  asIs: boolean;
  /** 会話から続く「と言った。」の行も下げる（書き手によって違うので、原文に合わせる） */
  quoteTails: boolean;
}

/** 原文の下げ方から、その作品の下げ方を決める */
export function indentRule(genre: string, originals: string[]): IndentRule {
  let indented = 0;
  let flush = 0;
  for (const text of originals) {
    let prev = "";
    for (const line of text.split("\n")) {
      const body = line.trimStart();
      if (!body) continue;
      if (QUOTE_LINE.test(prev) && AFTER_QUOTE.test(body)) {
        if (body.length < line.length) indented++;
        else flush++;
      }
      prev = line;
    }
  }
  return { asIs: VERSE_GENRES.has(genre), quoteTails: indented > flush };
}

/** 見出しや句ではなく、文として続いている行か（ルビの読みも入れて数えるので、長さはだいたい） */
const isSentence = (text: string) => SENTENCE_END.test(text) || text.length > 40;

/** 章の行ごとに、1 字下げて出すかどうか。もとからあきのある行は、そのまま出すので下げない */
export function indentedLines(lines: string[], rule: IndentRule): boolean[] {
  let prev = "";
  return lines.map((line) => {
    const text = line.trim();
    if (!text) return false;
    const tail = QUOTE_LINE.test(prev) && AFTER_QUOTE.test(text);
    prev = line;
    if (rule.asIs || /^[\s　]/.test(line)) return false;
    // かなのない行は、漢詩や外国語の引用
    if (OPENING.test(text) || !isSentence(text) || !KANA.test(text)) return false;
    return !tail || rule.quoteTails;
  });
}
