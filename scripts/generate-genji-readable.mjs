#!/usr/bin/env node
/**
 * Generate comprehensive readable versions for all 33 Genji chapters.
 * Goes beyond simple replacements — adds inline glosses for court terms,
 * modernizes grammar patterns, and simplifies archaic expressions.
 */
import { syncPunchlineIds } from "./lib/punchline-sections.mjs";
import { readFileSync, writeFileSync } from "fs";

const WORKS_DIR = "/Users/fumiyamifune/Desktop/hitofumi/src/data/works";

// ── Phase 1: Court/period term glosses (add furigana-style inline notes) ──
const courtGlosses = [
  [/御息所/g, "御息所（みやすどころ＝皇子の母）"],
  [/女御/g, "女御（にょご）"],
  [/更衣(?!の通り|が|は|を|も|母子|だけ|の(?:退|出|住|心|世))/g, "更衣（こうい）"],
  [/入内/g, "入内（じゅだい＝天皇のもとへ嫁ぐこと）"],
  [/袴着/g, "袴着（はかまぎ＝子供の成長祝い）"],
  [/裳着/g, "裳着（もぎ＝女子の成人式）"],
  [/薫物合わせ/g, "薫物合わせ（たきものあわせ＝お香の品評会）"],
  [/外戚/g, "外戚（がいせき＝母方の親族）"],
  [/斎宮/g, "斎宮（さいぐう＝伊勢神宮に奉仕する皇女）"],
  [/斎院/g, "斎院（さいいん＝賀茂神社に奉仕する皇女）"],
  [/東宮/g, "東宮（とうぐう＝皇太子）"],
  [/輦車/g, "輦車（れんしゃ＝手引きの車）"],
  [/青海波/g, "青海波（せいがいは＝雅楽の舞）"],
  [/六条院/g, "六条院（ろくじょういん＝源氏の邸宅）"],
];

// ── Phase 2: Archaic vocabulary → modern equivalents ──
const vocabModernize = [
  // 動詞
  [/恃む/g, "頼む"],
  [/醸され/g, "引き起こされ"],
  [/量んで/g, "募って"],
  [/辱しめ/g, "はずかしめ"],
  [/侍し/g, "おそばに控え"],
  [/憐れを/g, "あわれみを"],
  [/襲うた/g, "襲った"],
  [/燻らし/g, "くゆらし"],
  [/恐縮して/g, "恐れ入って"],
  [/たりえた/g, "でいられた"],
  [/堪えがたく/g, "耐えがたく"],
  [/めいらせ/g, "沈ませ"],

  // 名詞・形容詞
  [/嫉妬の焔/g, "嫉妬の炎"],
  [/口惜し/g, "悔し"],
  [/宿直所/g, "夜の詰め所"],
  [/宿直/g, "夜勤"],
  [/前駆/g, "先払い"],
  [/蔀風/g, "格子戸"],
  [/前栽/g, "庭の草木"],
  [/指貫/g, "袴"],
  [/直衣/g, "普段着の装束"],
  [/几帳/g, "仕切りの帳"],
  [/薫物/g, "お香"],
  [/生絹/g, "うすぎぬ"],
  [/随身/g, "お供の者"],
  [/殿上/g, "宮中"],
  [/端隠し/g, "目隠しの垣根"],
  [/檜垣/g, "ひのき垣根"],
  [/上げ格子/g, "上げ戸"],
  [/通い路/g, "通り道"],
  [/通い廊下/g, "渡り廊下"],
  [/寵姫/g, "寵愛を受けた女性"],
  [/後宮/g, "後宮（天皇の妃たちの住まい）"],
  [/煩い/g, "わざわい"],
  [/馬嵬の駅/g, "馬嵬（ばかい）の悲劇"],
  [/御寵愛/g, "ご寵愛"],
  [/御愛寵/g, "ご愛情"],
  [/御覚醒/g, "お目覚め"],
  [/御聖徳/g, "ご聖徳"],
  [/思召し/g, "お考え"],
  [/思召/g, "お考え"],
  [/大御心/g, "帝のお心"],
  [/御尊貴/g, "お尊い"],
  [/宣旨/g, "宣旨（せんじ＝天皇の命令）"],
  [/有識者/g, "見識のある人々"],
  [/不恰好/g, "不格好"],
  [/蔵人/g, "蔵人（くろうど＝天皇の側近）"],

  // 蔭・蔭
  [/蔭で/g, "陰で"],
  [/蔭に/g, "陰に"],
];

// ── Phase 3: Grammar modernization ──
const grammarModernize = [
  // ～であった → ～だった (but preserve some for literary tone)
  [/であった。/g, "だった。"],
  [/のであった(?=[。、])/g, "のだった"],
  [/ものであった/g, "ものだった"],
  [/ことであった/g, "ことだった"],
  [/ばかりであった/g, "ばかりだった"],
  [/ようであった/g, "ようだった"],
  [/ふうであった/g, "ふうだった"],

  // ～のである → ～のだ
  [/のである(?=[。、])/g, "のだ"],
  [/ものである(?=[。、])/g, "ものだ"],
  [/ことである(?=[。、])/g, "ことだ"],
  [/からである(?=[。、])/g, "からだ"],
  [/ためである(?=[。、])/g, "ためだ"],

  // おいでになる系（過度な敬語の簡略化）
  [/おいでになった/g, "いらっしゃった"],
  [/おいでになる/g, "いらっしゃる"],
  [/おいでになり/g, "いらっしゃり"],
  [/おいでになれ/g, "いらっしゃれ"],
  [/おできにならぬ/g, "おできにならない"],
  [/おできにならない/g, "おできにならない"],

  // あそばす系
  [/あそばす(?=[。、])/g, "なさる"],
  [/あそばされ/g, "なされ"],
  [/あそばし/g, "なさり"],

  // ～ぬ → ～ない
  [/わからぬ/g, "わからない"],
  [/知らぬ/g, "知らない"],
  [/見えぬ/g, "見えない"],
  [/ならぬ/g, "ならない"],
  [/できぬ/g, "できない"],
  [/行かぬ/g, "行かない"],
  [/持たぬ/g, "持たない"],
  [/言えぬ/g, "言えない"],
  [/思えぬ/g, "思えない"],
  [/得ぬ/g, "得ない"],
  [/せぬ/g, "しない"],
  [/おらぬ/g, "いない"],
  [/通れぬ/g, "通れない"],
  [/通らぬ/g, "通らない"],
  [/劣らぬ/g, "劣らない"],
  [/切れぬ/g, "切れない"],
  [/言わぬ/g, "言わない"],
  [/堪えぬ/g, "堪えない"],
  [/動かぬ/g, "動かない"],
  [/見ぬ/g, "見ない"],
  [/聞かぬ/g, "聞かない"],
  [/思わぬ/g, "思わない"],
  [/知れぬ/g, "知れない"],
  [/得ぬ/g, "得ない"],

  // ～ねばならぬ → ～なければならない
  [/ねばならぬ/g, "なければならない"],
  [/ねばならない/g, "なければならない"],

  // 旧表現→現代表現
  [/云う/g, "言う"],
  [/云った/g, "言った"],
  [/云って/g, "言って"],
  [/に就いて/g, "について"],
  [/に於いて/g, "において"],
  [/に於ける/g, "における"],
  [/殆んど/g, "ほとんど"],
  [/殆ど/g, "ほとんど"],
  [/勿論/g, "もちろん"],
  [/尤も/g, "もっとも"],
  [/何故/g, "なぜ"],
  [/但し/g, "ただし"],
  [/従って/g, "したがって"],
  [/即ち/g, "すなわち"],
  [/所謂/g, "いわゆる"],
  [/先ず/g, "まず"],
  [/殊に/g, "とりわけ"],
  [/殊更/g, "ことさら"],
  [/遂に/g, "ついに"],
  [/暫く/g, "しばらく"],
  [/漸く/g, "ようやく"],
  [/恐らく/g, "おそらく"],
  [/果して/g, "はたして"],
  [/忽ち/g, "たちまち"],

  // 行なう→行う
  [/行なわ/g, "行わ"],
  [/行なっ/g, "行っ"],
  [/行なう/g, "行う"],
];

function modernize(text) {
  let result = text;

  // Apply court glosses only on first occurrence per section
  const usedGlosses = new Set();
  for (const [pattern, replacement] of courtGlosses) {
    if (usedGlosses.has(replacement)) continue;
    const match = result.match(pattern);
    if (match) {
      // Replace only first occurrence with gloss
      result = result.replace(pattern, (m, ...args) => {
        if (usedGlosses.has(replacement)) return m;
        usedGlosses.add(replacement);
        return replacement;
      });
    }
  }

  // Apply vocabulary modernization
  for (const [pattern, replacement] of vocabModernize) {
    result = result.replace(pattern, replacement);
  }

  // Apply grammar modernization
  for (const [pattern, replacement] of grammarModernize) {
    result = result.replace(pattern, replacement);
  }

  return result;
}

// Process all 33 chapters
let totalChanged = 0;
for (let i = 1; i <= 33; i++) {
  const num = String(i).padStart(2, "0");
  const path = `${WORKS_DIR}/genji_${num}.json`;

  try {
    const work = JSON.parse(readFileSync(path, "utf-8"));

    for (const section of work.sections) {
      const readable = modernize(section.original);
      section.readable = readable !== section.original ? readable : "";
    }

    // readable が変わると一文の入るセクションも変わりうるので、一覧を本文に合わせる
    syncPunchlineIds(work);
    writeFileSync(path, JSON.stringify(work, null, 2) + "\n", "utf-8");
    const diffCount = work.sections.filter(s => s.readable).length;
    totalChanged += diffCount;

    // Show sample diff for first section
    if (i === 1) {
      const s = work.sections[0];
      if (s.readable) {
        const origSnip = s.original.slice(100, 350);
        const readSnip = s.readable.slice(100, 350);
        console.log("=== Sample (01 桐壺 section 1) ===");
        console.log("ORIG:", origSnip.slice(0, 120));
        console.log("READ:", readSnip.slice(0, 120));
        console.log();
      }
    }
    console.log(`${num}: ${diffCount}/${work.sections.length} sections with readable`);
  } catch (e) {
    console.error(`${num}: ERROR - ${e.message}`);
  }
}

console.log(`\nDone! ${totalChanged} sections modernized.`);
