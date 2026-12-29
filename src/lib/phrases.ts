/**
 * 日本語の一文を「文節らしいまとまり」に分ける（改行してよい位置を決めるため）。
 *
 * CSS の word-break: auto-phrase は iPhone の Safari が対応しておらず、Chrome でも思った位置で切れないことがある。
 * そこで、改行してよい位置を <wbr> で自前で入れ、どの端末でも同じ改行にする。
 * 辞書は使わず、字の種類だけで決める（サーバーとブラウザで必ず同じ結果になる＝表示のずれが起きない）。
 *
 * 規則: 漢字・カタカナ・英数字・開きかっこ は、直前が ひらがな か 句読点・閉じかっこ なら新しいまとまりを始める。
 *       ひらがな は、直前が 句読点 なら新しいまとまりを始める（閉じかっこの後の助詞は続ける: 「我々」に）。
 *       「この・その・あの・どの」などは、直前がひらがなでも新しいまとまりを始め、後ろの語とは離さない（この町に）。
 *       「〜ことは」「〜のが」などの後にひらがなが続くときは、そこで区切る（防ぐことは｜できないし、）。
 *       「思い出す」「書き方」のような、送りがなをはさんだ一つの語は、途中で区切らない。
 * 例: 人間は｜堕落する。｜義士も｜聖女も｜堕落する。
 *       10字を超えるまとまりは、さらに助詞・て形のあとで区切る（任せて｜おきましてはできようの｜ないことかと）。
 *
 * さらに、句読点・閉じかっこ・小書きのかな・長音は直前の字と、開きかっこは直後の字と離さない（行頭・行末の禁則）。
 * 1行に収まらない長いまとまりは CSS で途中で折られるが、そのときも禁則は守られる。
 */

type CharClass = "kana" | "punct" | "open" | "close" | "other";

const OPEN = /[「『（(【〔［[“‘《〈]/;
const CLOSE = /[」』）)】〕］\]”’》〉]/;
const PUNCT = /[、。，．,.！？!?…‥・：；:;\s]/;
const HIRAGANA = /[ぁ-ゟ]/;
/** 行頭に置かない小書きのかな・長音 */
const SMALL = /[ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶー]/;
/** ひらがなでも、ここから新しいまとまりになりやすい語（連体詞・指示語） */
const PHRASE_STARTERS = ["この", "その", "あの", "どの", "こんな", "そんな", "あんな", "どんな"];
/** 「〜ことは」「〜のが」のあとにひらがなが続くときは、そこで区切ってよい（防ぐことは｜できないし、） */
const TOPIC_ENDINGS = ["ことは", "ことが", "ことを", "ことも", "ものは", "ものが", "ものを", "のは", "のが"];

/** 送りがなをはさんでも一つの語になる、前の側（思い・取り・受け）と、後ろの側の頭の字（出す・返す・方） */
const COMPOUND_HEAD = /(?:[一-龠々][りきぎしちみびえけげせべめれ]|[思言買食違笑洗使拭追縫争救吸誘狂酔舞生]い)$/;
const COMPOUND_TAIL = /[出上込返切合続付立抜捨散取消寄去変明殺過尽得始終越戻入離分落壊果直通回当残掛抱向巻茂留詰開広慣着違乱竦歩物方端殻]/;
/** 決まりでは拾えない、一つの語 */
const WHOLE_WORDS = ["見返り柳", "お歯ぐろ溝", "かすり傷"];
/** 頭に付く お・ご の前に来る字（助詞）。「なお」「あお」「りんご」のような語の途中は含めない */
const BEFORE_HONORIFIC = /[はがをにでともの]/;

/** i 番目の字が、漢字の頭に付く お・ご か（お釈迦様・ご承知） */
function isHonorific(chars: string[], i: number): boolean {
  if (!/[おご]/.test(chars[i] ?? "") || !/[一-龠々]/.test(chars[i + 1] ?? "")) return false;
  const before = chars[i - 1];
  return before === undefined || classOf(before) !== "kana" || BEFORE_HONORIFIC.test(before);
}

/** i 番目の字の前が、一つの語の途中か */
function insideWord(chars: string[], i: number): boolean {
  const before = chars.slice(Math.max(0, i - 4), i).join("");
  if (COMPOUND_HEAD.test(before) && COMPOUND_TAIL.test(chars[i])) return true;
  const after = chars.slice(i, i + 4).join("");
  return WHOLE_WORDS.some((w) => {
    for (let k = 1; k < w.length; k++) if (before.endsWith(w.slice(0, k)) && after.startsWith(w.slice(k))) return true;
    return false;
  });
}

function classOf(ch: string): CharClass {
  if (HIRAGANA.test(ch)) return "kana";
  if (OPEN.test(ch)) return "open";
  if (CLOSE.test(ch)) return "close";
  if (PUNCT.test(ch)) return "punct";
  return "other";
}

/** 改行してはいけない最小単位（1〜2字）。句読点は前の字に、開きかっこは次の字にくっつける */
export type PhraseUnit = string;

/** まとまり（改行してよいのはまとまりの間だけ）の配列。各まとまりは分けてはいけない単位の配列 */
export function splitPhraseUnits(text: string): PhraseUnit[][] {
  const chars = Array.from(text);
  const classes: CharClass[] = [];
  for (const ch of chars) {
    const prev = classes[classes.length - 1];
    // 長音「ー」は直前の字と同じ扱い
    classes.push(ch === "ー" && prev ? prev : classOf(ch));
  }

  const groups: PhraseUnit[][] = [];
  let units: PhraseUnit[] = [];
  for (let i = 0; i < chars.length; i++) {
    const c = classes[i];
    const prev = i > 0 ? classes[i - 1] : null;
    const rest = chars.slice(i, i + 4).join("");
    // 「この」などだけでできたまとまりの直後は、続けて一つのまとまりにする
    const current = units.join("");
    const afterStarter = PHRASE_STARTERS.includes(current);
    const afterTopic = Array.from(current).length >= 3 && TOPIC_ENDINGS.some((w) => current.endsWith(w));
    const startsNew =
      prev !== null &&
      !afterStarter &&
      !(c === "other" && prev === "kana" && (insideWord(chars, i) || isHonorific(chars, i - 1))) &&
      ((c === "kana" && isHonorific(chars, i)) ||
        ((c === "other" || c === "open") && (prev === "kana" || prev === "punct" || prev === "close")) ||
        (c === "kana" && prev === "punct") ||
        (c === "kana" && prev === "kana" && PHRASE_STARTERS.some((w) => rest.startsWith(w))) ||
        (c === "kana" && afterTopic));
    if (startsNew && units.length) {
      groups.push(units);
      units = [];
    }
    const glueToPrev = (c === "punct" || c === "close" || SMALL.test(chars[i])) && units.length > 0;
    const lastUnit = units[units.length - 1];
    const prevIsOpen = lastUnit !== undefined && OPEN.test(Array.from(lastUnit).pop() ?? "") && lastUnit.length === 1;
    if (glueToPrev || prevIsOpen) {
      units[units.length - 1] = lastUnit + chars[i];
    } else {
      units.push(chars[i]);
    }
  }
  if (units.length) groups.push(units);
  return groups.flatMap(softSplit);
}

/** これより長いまとまりは、スマホの1行に収まらないことが多いので、さらに区切る */
const LONG_GROUP = 10;
/** 長いまとまりの中で、ここで終わる字のあとは改行してよい（助詞・て形。「で」「と」は語の途中にも多いので使わない） */
const SOFT_END = /[てはをがにのも]$/;
/** ただし次がこの字で始まるときは続ける（では・には・ので・ことか などを離さない） */
const SOFT_BLOCK_NEXT = /^[はもをがのにでとへやかねよばけ]/;
/** 「上がらない」「広がり」の「が」は助詞ではないので、区切らない */
const VERB_GA = /^[らりるれろっ]/;

/**
 * ひらがなが長く続くまとまり（任せておきましてはできようのないことかと 等）は、
 * そのままだと CSS が字の途中で折ってしまう。助詞のあとで区切って、まだ自然な位置で改行させる。
 * 区切ったあとの各まとまりは3字以上にする。
 */
function softSplit(group: PhraseUnit[]): PhraseUnit[][] {
  const lens = group.map((u) => Array.from(u).length);
  const total = lens.reduce((a, b) => a + b, 0);
  if (total <= LONG_GROUP) return [group];
  const out: PhraseUnit[][] = [];
  let cur: PhraseUnit[] = [];
  let curLen = 0;
  let rest = total;
  for (let k = 0; k < group.length; k++) {
    cur.push(group[k]);
    curLen += lens[k];
    rest -= lens[k];
    const next = group[k + 1];
    if (next === undefined || curLen < 3 || rest < 3) continue;
    const nextClass = classOf(Array.from(next)[0]);
    if (SOFT_END.test(group[k]) && (nextClass === "kana" || nextClass === "other") && !SOFT_BLOCK_NEXT.test(next) && !(group[k].endsWith("が") && VERB_GA.test(next))) {
      out.push(cur);
      cur = [];
      curLen = 0;
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** まとまりを文字列で（確認用） */
export function splitPhrases(text: string): string[] {
  return splitPhraseUnits(text).map((g) => g.join(""));
}
