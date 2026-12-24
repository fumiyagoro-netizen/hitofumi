#!/usr/bin/env node
/**
 * 源氏物語（与謝野晶子訳）の生テキストファイルからwork JSONファイルを生成するスクリプト
 * Usage: node scripts/generate-genji-json.mjs
 */

import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { syncPunchlineIds } from './lib/punchline-sections.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const RAW_DIR = join(__dirname, 'genji-raw');
const OUTPUT_DIR = join(__dirname, '..', 'src', 'data', 'works');

// Chapter metadata
const CHAPTERS = [
  { num: '01', title: '桐壺', subtitle: 'きりつぼ' },
  { num: '02', title: '帚木', subtitle: 'ははきぎ' },
  { num: '03', title: '空蝉', subtitle: 'うつせみ' },
  { num: '04', title: '夕顔', subtitle: 'ゆうがお' },
  { num: '05', title: '若紫', subtitle: 'わかむらさき' },
  { num: '06', title: '末摘花', subtitle: 'すえつむはな' },
  { num: '07', title: '紅葉賀', subtitle: 'もみじのが' },
  { num: '08', title: '花宴', subtitle: 'はなのえん' },
  { num: '09', title: '葵', subtitle: 'あおい' },
  { num: '10', title: '榊', subtitle: 'さかき' },
  { num: '11', title: '花散里', subtitle: 'はなちるさと' },
  { num: '12', title: '須磨', subtitle: 'すま' },
  { num: '13', title: '明石', subtitle: 'あかし' },
  { num: '14', title: '澪標', subtitle: 'みおつくし' },
  { num: '15', title: '蓬生', subtitle: 'よもぎう' },
  { num: '16', title: '関屋', subtitle: 'せきや' },
  { num: '17', title: '絵合', subtitle: 'えあわせ' },
  { num: '18', title: '松風', subtitle: 'まつかぜ' },
  { num: '19', title: '薄雲', subtitle: 'うすぐも' },
  { num: '20', title: '朝顔', subtitle: 'あさがお' },
  { num: '21', title: '乙女', subtitle: 'おとめ' },
  { num: '22', title: '玉鬘', subtitle: 'たまかずら' },
  { num: '23', title: '初音', subtitle: 'はつね' },
  { num: '24', title: '胡蝶', subtitle: 'こちょう' },
  { num: '25', title: '蛍', subtitle: 'ほたる' },
  { num: '26', title: '常夏', subtitle: 'とこなつ' },
  { num: '27', title: '篝火', subtitle: 'かがりび' },
  { num: '28', title: '野分', subtitle: 'のわき' },
  { num: '29', title: '行幸', subtitle: 'みゆき' },
  { num: '30', title: '藤袴', subtitle: 'ふじばかま' },
  { num: '31', title: '真木柱', subtitle: 'まきばしら' },
  { num: '32', title: '梅が枝', subtitle: 'うめがえ' },
  { num: '33', title: '藤のうら葉', subtitle: 'ふじのうらば' },
];

// Chapter summaries and one-liners
const CHAPTER_INFO = {
  '01': {
    one_line: '帝の深い愛と、桐壺の更衣の悲しき運命',
    summary: '帝に深く愛された桐壺の更衣は、他の后妃たちの嫉妬に苦しみながらも美しい皇子（光源氏）を生む。しかし更衣は若くして亡くなり、帝は悲嘆に暮れる。源氏は臣籍に下り「源氏」の姓を賜るが、亡き母に似た藤壺の宮に心を寄せ始める。',
  },
  '02': {
    one_line: '雨夜の品定め――理想の女性を語り合う青年たち',
    summary: '梅雨の夜、源氏と頭中将たちが理想の女性について語り合う「雨夜の品定め」が展開される。中流の女性にこそ魅力があるという議論から、源氏は紀伊守の邸で人妻・空蝉に出会い、一夜の契りを結ぶ。しかし空蝉は源氏を拒み続ける。',
  },
  '03': {
    one_line: '空蝉の薄衣を残して逃げる、切ない恋の行方',
    summary: '源氏は再び空蝉のもとを訪れるが、空蝉は気配を察して薄衣一枚を残し逃げてしまう。源氏は残された衣を抱きしめて嘆く。身分違いの恋に苦しみながらも忘れられない空蝉への想いが描かれる短い帖。',
  },
  '04': {
    one_line: '夕顔の花に導かれた恋と、突然の死の衝撃',
    summary: '源氏は五条の粗末な家に咲く夕顔の花をきっかけに、素性の知れない美しい女と恋に落ちる。荒れた院に連れ出した夜、女は物の怪に取り憑かれて突然亡くなってしまう。源氏は深い悲しみと恐怖に打ちのめされる。',
  },
  '05': {
    one_line: '紫の上との出会い――運命の少女を垣間見る',
    summary: '病の治療で北山を訪れた源氏は、藤壺に瓜二つの少女・若紫を垣間見て心を奪われる。一方で藤壺との禁断の密通が実り、藤壺は源氏の子を身ごもる。源氏は若紫を引き取り、自らの理想の女性に育てようとする。',
  },
  '06': {
    one_line: '赤い鼻の姫君――末摘花との滑稽な恋',
    summary: '故常陸宮の姫君・末摘花の噂を聞いた源氏は好奇心から訪れるが、雪の朝に初めて見た姫君の容貌は、赤い鼻に象のような顔という衝撃的なものだった。それでも源氏は責任を感じ、不器量な姫君の面倒を見続ける。',
  },
  '07': {
    one_line: '紅葉の賀の青海波――源氏の美と栄光の頂点',
    summary: '朱雀院の行幸で源氏は青海波を舞い、その美しさは見る者すべてを感動させる。一方、藤壺は源氏との密通の子を帝の皇子として出産し、深い罪の意識に苛まれる。源氏の栄華と秘めた罪が交差する帖。',
  },
  '08': {
    one_line: '花の宴の夜、朧月夜との運命的な出会い',
    summary: '春の花の宴の夜、酔った源氏は弘徽殿の細殿で美しい女性と出会い、一夜を共にする。彼女は右大臣の娘・朧月夜であり、東宮の妃候補だった。この出会いが後に源氏の運命を大きく狂わせることになる。',
  },
  '09': {
    one_line: '葵の上と六条御息所、車争いに燃える嫉妬の炎',
    summary: '賀茂の祭りで葵の上と六条御息所の車が場所を争い、御息所は恥辱を受ける。その怨念は生霊となって葵の上を苦しめ、出産直後に葵の上は命を落とす。源氏は深い悲しみの中、若紫と正式に結ばれる。',
  },
  '10': {
    one_line: '藤壺の出家と、源氏を取り巻く政治の暗雲',
    summary: '桐壺院が崩御し、源氏の後ろ盾が失われる。弘徽殿の大后が権力を握り、源氏への風当たりが強まる。藤壺は源氏との関係を断つために出家を決意。源氏は六条御息所との別れや朧月夜との密会の露見など、苦境に立たされる。',
  },
  '11': {
    one_line: '花散里を訪ねる源氏の、静かな慰めのひととき',
    summary: '政治的な逆境の中、源氏は麗景殿の女御とその妹・花散里を訪ねる。華やかさはないが穏やかで心優しい花散里との語らいに、源氏は束の間の安らぎを見出す。橘の香りと杜鵑の声が印象的な短い帖。',
  },
  '12': {
    one_line: '須磨への退去――栄華から流謫への転落',
    summary: '朧月夜との密会が発覚し、政治的に追い詰められた源氏は自ら須磨への退去を決意する。別れを惜しむ人々との涙の場面が続き、須磨での侘しい暮らしが始まる。嵐の夜、亡き桐壺院が夢に現れて源氏を導く。',
  },
  '13': {
    one_line: '明石の浦での出会い――入道の娘との新たな恋',
    summary: '嵐の後、亡父の導きで明石に移った源氏は、明石の入道の娘と出会い恋に落ちる。身分違いを恥じる明石の君との切ない恋が描かれる。やがて都から召還の知らせが届き、源氏は明石の君を残して帰京の途につく。',
  },
  '14': {
    one_line: '帰京した源氏の復権と、明石の姫君の誕生',
    summary: '帰京した源氏は急速に復権し、権大納言に昇進する。住吉大社への参詣では偶然明石の君の一行と遭遇する。明石の君は姫君を出産するが、身分の差に悩み続ける。源氏は六条院の造営を構想し始める。',
  },
  '15': {
    one_line: '荒れ果てた屋敷で待ち続けた末摘花の一途さ',
    summary: '源氏が須磨に退去している間、末摘花の屋敷はすっかり荒れ果てていた。それでも末摘花は源氏を待ち続け、周囲の勧めにも動じなかった。帰京した源氏は荒廃した邸を見て心を打たれ、末摘花の面倒を見ることを決める。',
  },
  '16': {
    one_line: '逢坂の関で空蝉と再会する運命の偶然',
    summary: '源氏が石山寺に参詣する日、偶然にも常陸から帰京する空蝉の一行と逢坂の関で行き違う。源氏は弟の右衛門佐を通じて手紙を送り、変わらぬ想いを伝える。空蝉は尼となった身を恥じながらも返歌を詠む短い帖。',
  },
  '17': {
    one_line: '絵を通じた文化の競い合いと、梅壺の入内',
    summary: '冷泉帝の後宮で、梅壺の女御（前斎宮）と弘徽殿の女御の間で絵合わせの勝負が行われる。源氏方の梅壺が勝利し、源氏の政治的地位も強化される。芸術を通じた権力争いが優雅に描かれる帖。',
  },
  '18': {
    one_line: '松風に乗せた明石の君の琴の音と別離の悲しみ',
    summary: '源氏は嵯峨の大井の邸に明石の君を迎え入れる。しかし姫君の将来を考え、紫の上の養女とすることを提案する。明石の君は幼い娘との別れに涙しながらも、娘の幸せのために承諾する。松風の音が別離の悲しみを象徴する。',
  },
  '19': {
    one_line: '薄雲の空に重なる別れと、冷泉帝の出生の秘密',
    summary: '明石の姫君が紫の上のもとへ引き取られ、明石の君は悲嘆に暮れる。藤壺が崩御し、源氏は深い悲しみに沈む。冷泉帝は自身の出生の秘密を知り、源氏に譲位しようとするが、源氏はそれを辞退する。',
  },
  '20': {
    one_line: '朝顔の姫君への想いと、紫の上の嫉妬',
    summary: '源氏は従姉妹の朝顔の姫君に改めて求愛するが、姫君はきっぱりと拒絶する。紫の上は嫉妬に苦しみ、源氏との関係に不安を覚える。雪の夜、源氏は過去の女性たちを回想し、紫の上を慰める。',
  },
  '21': {
    one_line: '六条院の完成と、夕霧の青春の始まり',
    summary: '源氏は壮大な六条院を完成させ、四季の町にそれぞれの女性たちを住まわせる。息子の夕霧は大学に入り、幼馴染の雲居雁と恋に落ちるが、内大臣に引き裂かれる。若い世代の恋模様が始まる帖。',
  },
  '22': {
    one_line: '玉鬘の発見――筑紫から都へ、数奇な運命の姫君',
    summary: '夕顔の遺児・玉鬘は筑紫で成長し、大夫の監の求婚から逃れて上京する。源氏は玉鬘を見つけ出し、実の娘として六条院に引き取る。玉鬘の美しさに心を動かされる源氏の複雑な感情が描かれる。',
  },
  '23': {
    one_line: '新年の六条院、それぞれの女性への心配り',
    summary: '新年を迎えた六条院で、源氏は各町の女性たちを訪ね歩く。紫の上、明石の君、花散里、玉鬘それぞれに合った贈り物と歌を交わす。華やかで穏やかな正月の情景が描かれる短い帖。',
  },
  '24': {
    one_line: '胡蝶舞う春の六条院、玉鬘に群がる求婚者たち',
    summary: '春の六条院で舟遊びや舞楽が催され、華やかな宴が繰り広げられる。玉鬘の美しさの評判が広まり、多くの貴公子たちが求婚の手紙を送ってくる。源氏自身も養父でありながら玉鬘への恋心を抑えきれない。',
  },
  '25': {
    one_line: '蛍の光に照らし出された玉鬘の美しさ',
    summary: '源氏は蛍を放って玉鬘の美しい横顔を兵部卿の宮に見せるという大胆な計略を行う。物語論が展開され、源氏は物語の価値について語る。玉鬘への求婚者たちの競争はますます激しくなる。',
  },
  '26': {
    one_line: '内大臣の隠し子・近江の君の滑稽な登場',
    summary: '内大臣は玉鬘を源氏に先を越されたことを悔しがり、自らも隠し子の近江の君を引き取る。しかし近江の君は田舎育ちで品がなく、宮中の笑いものになってしまう。玉鬘と近江の君の対照が描かれる。',
  },
  '27': {
    one_line: '篝火の明かりに浮かぶ玉鬘の美しさと、源氏の苦悩',
    summary: '秋の夜、源氏は玉鬘のもとで琴を教えながら過ごす。篝火の明かりに照らされた玉鬘の美しさに心を乱されながらも、立ち去りがたい源氏の姿が描かれる。頭中将らとの合奏の場面で幕を閉じる短い帖。',
  },
  '28': {
    one_line: '野分の嵐の中、夕霧が垣間見た紫の上の美しさ',
    summary: '激しい野分（台風）が六条院を襲う。夕霧は見舞いに訪れた際、偶然に紫の上の姿を垣間見て、その美しさに衝撃を受ける。各町の女性たちの様子が野分の被害とともに描かれる。',
  },
  '29': {
    one_line: '行幸の華やかさと、玉鬘の縁談の行方',
    summary: '冷泉帝の大原野への行幸が華やかに行われる。源氏は玉鬘の実父・内大臣との和解を図り、玉鬘の出自を明かす。尚侍として宮中に出仕させる計画が進む中、玉鬘の将来をめぐる思惑が交錯する。',
  },
  '30': {
    one_line: '藤袴の香りとともに、夕霧が玉鬘への恋心を告白',
    summary: '玉鬘の出仕が近づく中、夕霧は義姉にあたる玉鬘に恋心を打ち明ける。藤袴の花を手に、切ない歌を詠む夕霧。玉鬘は内大臣との対面を果たし、実の親子の情を確かめ合う。',
  },
  '31': {
    one_line: '真木柱に歌を残して去る少女の悲しみ',
    summary: '鬚黒の大将が玉鬘と結婚するが、正妻の北の方は嫉妬のあまり精神を病む。北の方の幼い娘・真木柱は、慣れ親しんだ柱の割れ目に歌を残して母とともに実家に去る。子供の悲しみが胸を打つ帖。',
  },
  '32': {
    one_line: '梅の香りに満ちた六条院での薫物合わせ',
    summary: '明石の姫君の裳着の準備が進む中、六条院で薫物合わせが催される。源氏や紫の上がそれぞれ秘伝の薫物を調合し、その優劣を競う。梅の花の香りが漂う優雅な情景の中、姫君の入内も近づく。',
  },
  '33': {
    one_line: '藤の裏葉のように表裏なく、和解と慶事の帖',
    summary: '内大臣と源氏の和解が成り、夕霧と雲居雁の結婚がようやく実現する。明石の姫君の入内も決まり、六条院は慶事に包まれる。長く対立していた二つの家が結ばれ、源氏の栄華は頂点に達する。',
  },
};

// Emotion keywords for punchline selection
const EMOTIONS = ['哀愁', '恋慕', '孤独', '嫉妬', '美', '無常', '決意', '悲嘆', '郷愁', '切なさ', '苦悩', '慈愛', '誇り', '諦念', '憧憬', '幽玄', '寂寥'];

/**
 * Split text into paragraphs based on double newlines
 */
function splitIntoParagraphs(text) {
  return text.split(/\n\n+/).map(p => p.trim()).filter(p => p.length > 0);
}

/**
 * Group paragraphs into sections of approximately targetSize characters
 */
function groupIntoSections(paragraphs, targetMin = 2000, targetMax = 4000) {
  const sections = [];
  let current = [];
  let currentLen = 0;

  for (const para of paragraphs) {
    const paraLen = para.length;

    // If adding this paragraph would exceed targetMax and we already have content,
    // start a new section
    if (currentLen > 0 && currentLen + paraLen > targetMax) {
      sections.push(current.join('\n\n'));
      current = [para];
      currentLen = paraLen;
    } else {
      current.push(para);
      currentLen += paraLen;

      // If we've reached a good size range, close this section
      if (currentLen >= targetMin && paragraphs.indexOf(para) < paragraphs.length - 1) {
        // Only close if the next paragraph would bring us over targetMax
        const nextIdx = paragraphs.indexOf(para) + 1;
        if (nextIdx < paragraphs.length && currentLen + paragraphs[nextIdx].length > targetMax) {
          sections.push(current.join('\n\n'));
          current = [];
          currentLen = 0;
        }
      }
    }
  }

  if (current.length > 0) {
    sections.push(current.join('\n\n'));
  }

  // If we ended up with a very short last section, merge it with the previous
  if (sections.length > 1 && sections[sections.length - 1].length < 500) {
    const last = sections.pop();
    sections[sections.length - 1] += '\n\n' + last;
  }

  return sections;
}

/**
 * Generate a short section title (2-4 chars) based on content
 */
function generateSectionTitle(text, sectionIndex, totalSections) {
  // Extract key nouns/themes from the text
  const patterns = [
    { re: /帝|天皇|御代/, title: '帝' },
    { re: /更衣|桐壺/, title: '更衣' },
    { re: /藤壺/, title: '藤壺' },
    { re: /紫の上|若紫|紫/, title: '紫' },
    { re: /夕顔/, title: '夕顔' },
    { re: /空蝉/, title: '空蝉' },
    { re: /末摘花/, title: '末摘' },
    { re: /明石/, title: '明石' },
    { re: /六条院/, title: '六条' },
    { re: /六条御息所|御息所/, title: '御息所' },
    { re: /須磨/, title: '須磨' },
    { re: /玉鬘/, title: '玉鬘' },
    { re: /夕霧/, title: '夕霧' },
    { re: /雲居雁/, title: '雲居' },
    { re: /花散里/, title: '花散' },
    { re: /頭中将|内大臣/, title: '中将' },
    { re: /朧月夜/, title: '朧月' },
    { re: /葵/, title: '葵' },
    { re: /嵐|風|野分/, title: '嵐' },
    { re: /雪|冬/, title: '雪' },
    { re: /春|桜|花/, title: '花' },
    { re: /秋|紅葉/, title: '秋' },
    { re: /夏|暑/, title: '夏' },
    { re: /月|夜/, title: '月夜' },
    { re: /恋|愛/, title: '恋' },
    { re: /別れ|別離/, title: '別れ' },
    { re: /涙|泣/, title: '涙' },
    { re: /宴|祝/, title: '宴' },
    { re: /手紙|文/, title: '文' },
    { re: /歌|琴|笛|音楽/, title: '調べ' },
    { re: /夢/, title: '夢' },
    { re: /死|亡|崩/, title: '哀別' },
    { re: /祈|寺|仏/, title: '祈り' },
    { re: /旅|出発/, title: '旅路' },
  ];

  // Position-based fallback titles
  const positionTitles = ['序', '展開', '転換', '深層', '佳境', '結末', '余韻', '終章'];

  for (const { re, title } of patterns) {
    if (re.test(text.substring(0, 200))) {
      return title;
    }
  }

  // Fallback: use position-based titles
  if (totalSections <= 3) {
    return ['序', '中', '結'][sectionIndex] || '続';
  }
  const posIdx = Math.min(Math.floor(sectionIndex * positionTitles.length / totalSections), positionTitles.length - 1);
  return positionTitles[posIdx];
}

/**
 * Find notable/beautiful sentences from the text for punchlines.
 * Returns exact quotes from the text.
 */
function findPunchlines(text, chapterNum, chapterTitle, numPunchlines) {
  // Split into sentences
  const sentences = [];
  // Split on Japanese sentence endings
  const parts = text.split(/(?<=[。」])/);
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.length >= 15 && trimmed.length <= 150) {
      sentences.push(trimmed);
    }
  }

  // Score sentences based on literary quality indicators
  const scored = sentences.map(s => {
    let score = 0;

    // Poetic/emotional language
    if (/悲し|哀し|かなし/.test(s)) score += 3;
    if (/美し|うつくし/.test(s)) score += 3;
    if (/恋|愛|慕/.test(s)) score += 2;
    if (/涙|泣/.test(s)) score += 2;
    if (/月|花|風|雪|雨|霧|露/.test(s)) score += 2;
    if (/夢|幻|儚|はかな/.test(s)) score += 2;
    if (/心|胸|思/.test(s)) score += 1;
    if (/命|死|生/.test(s)) score += 2;
    if (/無常|世の中|人の世/.test(s)) score += 3;
    if (/運命|宿命|定め/.test(s)) score += 2;
    if (/孤独|寂し|さびし/.test(s)) score += 2;
    if (/光|輝|照/.test(s)) score += 1;
    if (/罪|苦し/.test(s)) score += 2;
    if (/嫉妬|恨|怨/.test(s)) score += 2;
    if (/誇り|栄華/.test(s)) score += 1;

    // Prefer sentences that are descriptive or emotionally resonant
    if (s.includes('のである') || s.includes('であった')) score += 1;

    // Avoid dialogue-heavy sentences (less impactful as standalone punchlines)
    if (s.startsWith('「') && s.endsWith('」')) {
      // But keep particularly impactful dialogue
      if (s.length > 30 && s.length < 80) score += 1;
      else score -= 1;
    }

    // Prefer moderate length
    if (s.length >= 30 && s.length <= 100) score += 1;

    // Penalize very short or fragment-like
    if (s.length < 20) score -= 2;

    // Penalize sentences that are mostly punctuation/spacing
    if ((s.match(/[、。「」（）]/g) || []).length > s.length / 5) score -= 1;

    return { text: s, score };
  });

  // Sort by score and take top candidates
  scored.sort((a, b) => b.score - a.score);

  // Select punchlines that are spread across the text
  const textLen = text.length;
  const selected = [];
  const usedPositions = new Set();

  for (const candidate of scored) {
    if (selected.length >= numPunchlines) break;

    const pos = text.indexOf(candidate.text);
    if (pos === -1) continue;

    const relPos = pos / textLen;
    // Check we don't have a punchline too close to an existing one
    const posSegment = Math.floor(relPos * 10);
    if (usedPositions.has(posSegment) && selected.length < numPunchlines - 1) {
      continue;
    }

    usedPositions.add(posSegment);
    selected.push({ ...candidate, position: relPos });
  }

  // If we still need more, just take top scored ones
  if (selected.length < numPunchlines) {
    for (const candidate of scored) {
      if (selected.length >= numPunchlines) break;
      if (selected.find(s => s.text === candidate.text)) continue;
      const pos = text.indexOf(candidate.text);
      selected.push({ ...candidate, position: pos / textLen });
    }
  }

  // Sort by position in text
  selected.sort((a, b) => a.position - b.position);

  return selected.map((s, idx) => {
    const posLabel = getPositionLabel(s.position);
    const emotion = detectEmotion(s.text);
    const id = `genji_${chapterNum}-${String(idx + 1).padStart(3, '0')}`;

    return {
      id,
      text: s.text,
      emotion,
      situation: generateSituation(emotion),
      impact_type: detectImpactType(s.text),
      position: posLabel,
      context_hint: generateContextHint(s.text, chapterTitle),
      explanation: generateExplanation(s.text, chapterTitle, chapterNum),
      hook: generateHook(emotion, chapterTitle),
      gradient: ['#9B59B6', '#8E44AD'],
      tags: ['源氏物語', getRelevantTag(s.text, chapterTitle)],
    };
  });
}

function getPositionLabel(relPos) {
  if (relPos < 0.1) return '冒頭';
  if (relPos < 0.3) return '序盤';
  if (relPos < 0.5) return '中盤';
  if (relPos < 0.7) return '後半';
  if (relPos < 0.9) return '終盤';
  return 'ラスト';
}

function detectEmotion(text) {
  if (/悲し|哀し|泣|涙/.test(text)) return '哀愁';
  if (/恋|愛|慕|惹/.test(text)) return '恋慕';
  if (/孤独|寂し|ひとり|一人/.test(text)) return '孤独';
  if (/嫉妬|妬|恨/.test(text)) return '嫉妬';
  if (/美し|美貌|艶|優美/.test(text)) return '美';
  if (/無常|儚|はかな|世の中/.test(text)) return '無常';
  if (/決意|覚悟|決心/.test(text)) return '決意';
  if (/苦し|辛|つら/.test(text)) return '苦悩';
  if (/懐かし|昔|過去/.test(text)) return '郷愁';
  if (/罪|報い/.test(text)) return '苦悩';
  if (/夢|幻/.test(text)) return '幽玄';
  if (/月|花|風|雪/.test(text)) return '幽玄';
  return '哀愁';
}

function generateSituation(emotion) {
  const situations = {
    '哀愁': '心に悲しみが訪れたとき',
    '恋慕': '誰かを想う夜に',
    '孤独': '一人でいることの意味を考えるとき',
    '嫉妬': '愛する人への執着に気づいたとき',
    '美': '美しいものに心を奪われたとき',
    '無常': '世の移ろいを感じたとき',
    '決意': '覚悟を決めなければならないとき',
    '苦悩': '心が引き裂かれるような思いのとき',
    '郷愁': '過去を振り返るとき',
    '幽玄': '言葉にできない感覚に包まれたとき',
    '切なさ': '大切なものとの別れを前にしたとき',
  };
  return situations[emotion] || '人の世の哀しさを感じたとき';
}

function detectImpactType(text) {
  if (/なぜ|どうして|いかに|であろうか/.test(text)) return '問い';
  if (/驚|衝撃|信じ/.test(text)) return '驚き';
  return '共感';
}

function generateContextHint(text, chapterTitle) {
  if (/帝|天皇/.test(text)) return `${chapterTitle}の帖における帝の心情`;
  if (/源氏/.test(text)) return `源氏の内面が描かれる場面`;
  if (/女|姫|君/.test(text)) return `女性の心情が浮かび上がる場面`;
  return `${chapterTitle}の帖の印象的な一節`;
}

function generateExplanation(text, chapterTitle, chapterNum) {
  const num = parseInt(chapterNum);
  if (num <= 10) {
    return `源氏物語の前半、${chapterTitle}の帖から。与謝野晶子の訳文は原文の格調を保ちながらも、現代の読者の心に直接響く力を持つ。この一節には、平安の宮廷に生きた人々の感情が凝縮されている。千年の時を超えて、人の心の本質は変わらないことを教えてくれる。`;
  }
  if (num <= 20) {
    return `源氏の栄華と苦悩が交錯する${chapterTitle}の帖より。与謝野晶子は明治から大正にかけて源氏物語を三度訳し直した。その情熱が生んだ訳文は、原作の美しさを損なうことなく、むしろ新たな命を吹き込んでいる。`;
  }
  return `六条院の華やかな世界を描く${chapterTitle}の帖より。源氏物語の後半は、多くの女性たちの運命が複雑に絡み合う。与謝野晶子の訳は、そうした人間関係の機微を見事に伝えている。`;
}

function generateHook(emotion, chapterTitle) {
  const hooks = {
    '哀愁': '千年前の涙が、今も胸に刺さる。',
    '恋慕': '恋の苦しみは、千年たっても変わらない。',
    '孤独': '誰かの孤独が、自分の孤独と重なる瞬間。',
    '嫉妬': '嫉妬の炎は、平安も令和も同じ熱さで燃える。',
    '美': '美しさの描写が、目の前に情景を浮かび上がらせる。',
    '無常': 'すべては移ろう。その真実が、ここにある。',
    '決意': '覚悟の言葉には、時代を超える力がある。',
    '苦悩': '苦しみの中にこそ、人間の本質が見える。',
    '郷愁': '戻れない過去への想いが、胸を締めつける。',
    '幽玄': '言葉の奥に、見えない世界が広がっている。',
    '切なさ': '別れの予感が、すべてを美しく見せる。',
  };
  return hooks[emotion] || `${chapterTitle}が語る、人の心の深淵。`;
}

function getRelevantTag(text, chapterTitle) {
  if (/恋|愛|慕/.test(text)) return '恋愛';
  if (/政|権|位/.test(text)) return '権力';
  if (/美|花|月|風/.test(text)) return '自然美';
  if (/悲|涙|泣/.test(text)) return '哀愁';
  if (/嫉妬|恨/.test(text)) return '嫉妬';
  if (/別|去|出/.test(text)) return '別離';
  return '宮廷';
}

/**
 * Process a single chapter file
 */
function processChapter(chapter) {
  const { num, title } = chapter;
  const filename = `${num}_${title}.txt`;
  const filepath = join(RAW_DIR, filename);

  console.log(`Processing ${filename}...`);

  let rawText;
  try {
    rawText = readFileSync(filepath, 'utf-8');
  } catch (e) {
    console.error(`  ERROR: Could not read ${filepath}: ${e.message}`);
    return null;
  }

  // The raw text content (full text for processing)
  const fullText = rawText.trim();

  // Split into paragraphs
  const paragraphs = splitIntoParagraphs(fullText);

  // Determine section sizes based on total text length
  const totalChars = fullText.length;
  let targetMin, targetMax;
  if (totalChars < 3000) {
    // Very short chapter - maybe 1-2 sections
    targetMin = totalChars;
    targetMax = totalChars + 1;
  } else if (totalChars < 6000) {
    targetMin = 1500;
    targetMax = 4000;
  } else {
    targetMin = 2000;
    targetMax = 4000;
  }

  const sectionTexts = groupIntoSections(paragraphs, targetMin, targetMax);

  // Determine number of punchlines based on text length
  let numPunchlines;
  if (totalChars < 3000) numPunchlines = 2;
  else if (totalChars < 5000) numPunchlines = 3;
  else if (totalChars < 10000) numPunchlines = 4;
  else if (totalChars < 20000) numPunchlines = 5;
  else numPunchlines = 6;

  // Find punchlines from the full text
  const punchlines = findPunchlines(fullText, num, title, numPunchlines);

  // Build sections with punchline_ids
  const sections = sectionTexts.map((text, idx) => {
    const sectionPunchlineIds = [];

    // Check which punchlines fall in this section
    for (const pl of punchlines) {
      if (text.includes(pl.text)) {
        sectionPunchlineIds.push(pl.id);
      }
    }

    return {
      section_id: idx + 1,
      title: generateSectionTitle(text, idx, sectionTexts.length),
      original: text,
      readable: '',
      punchline_ids: sectionPunchlineIds,
    };
  });

  // Calculate reading time
  const charCount = sectionTexts.reduce((sum, s) => sum + s.length, 0);
  const readingTimeMin = Math.max(1, Math.round(charCount / 400));

  const info = CHAPTER_INFO[num];

  const workJson = {
    work_id: `genji_${num}`,
    title: `源氏物語（${num} ${title}）`,
    author: '紫式部（与謝野晶子訳）',
    year: 1914,
    reading_time_min: readingTimeMin,
    char_count: charCount,
    one_line: info.one_line,
    summary: info.summary,
    gradient: ['#9B59B6', '#8E44AD'],
    punchlines,
    sections,
    genre: '小説',
    tags: ['源氏物語', '古典', '恋愛', '宮廷'],
  };

  return workJson;
}

// Main execution
console.log('=== 源氏物語 JSON生成スクリプト ===');
console.log(`Raw text directory: ${RAW_DIR}`);
console.log(`Output directory: ${OUTPUT_DIR}`);
console.log('');

let successCount = 0;
let errorCount = 0;

for (const chapter of CHAPTERS) {
  const result = processChapter(chapter);
  if (result) {
    // 同じ文が2つのセクションにあっても1つだけに入れる（ほかのスクリプトと同じ付け方）
    syncPunchlineIds(result);
    const outputPath = join(OUTPUT_DIR, `genji_${chapter.num}.json`);
    writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf-8');
    console.log(`  => Wrote ${outputPath}`);
    console.log(`     Sections: ${result.sections.length}, Punchlines: ${result.punchlines.length}, Chars: ${result.char_count}`);
    successCount++;
  } else {
    errorCount++;
  }
}

console.log('');
console.log(`=== Done! Success: ${successCount}, Errors: ${errorCount} ===`);
