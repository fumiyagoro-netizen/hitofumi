/** 作品づくりで API から返ってきたものを、機械で見る。外れた所を言葉で返す（空なら合格） */
import { TE, NG_WORDS, TAGS } from "./work-prompts.mjs";

const RUBY = /（[ぁ-んァ-ヺー、・ゝゞヽヾ\s]+）/g;
/** 読み仮名のかっこと｜を外す */
export const plain = (t) => (t ?? "").replace(RUBY, "").replace(/｜/g, "");
/** 説明のかっこも外した、字数を比べるための形 */
export const bare = (t) => plain(t).replace(/（[^（）]{1,40}）/g, "").replace(/\s/g, "");
/** 作品の字数（ルビの読みと空白を除く）と、読む時間（1分に400字）。もとの本文を章や段落ごとに並べて渡す */
export function counts(originals) {
  const char_count = originals.reduce((a, t) => a + plain(t).replace(/\s/g, "").length, 0);
  return { char_count, reading_time_min: Math.max(1, Math.round(char_count / 400)) };
}
const loose = (t) => plain(t).replace(/[\s「」『』]/g, "");

const OLD_KANA = /[ゐゑヰヱゝゞヽヾ]|／[＼″]|ませう|でせう|だらう|思ふ|云ふ|言ふ|やうに|さうして/;
const OLD_WORDS = ["すなわち", "しかるに", "ごとき", "ごとく", "べからず", "いえども", "せしむ", "畢竟", "なんとなれば", "あらざ", "所以"];
const META = /\*\*|^#{1,4} |補足[:：]|変換メモ|【\d+】/m;

/** 引用（「」『』（））の外だけを残す */
function outsideQuotes(t) {
  let prev;
  let s = t;
  do {
    prev = s;
    s = s.replace(/「[^「」]*」|『[^『』]*』|（[^（）]*）/g, "");
  } while (s !== prev);
  return s;
}

/** 「読みやすく」の段落1つ */
export function checkYomi(cfg, src, out) {
  const why = [];
  if (!out || !out.trim()) return ["空になっている"];
  if (/\n/.test(out)) why.push("段落の中に改行がある");
  if (META.test(out)) why.push("本文でない書き込みがまざっている");
  const te = TE[cfg.te];
  const a = bare(src).length;
  const b = bare(out).length;
  const slack = 12; // 短い段落は割合が大きく動くので、字数でも許す
  if (b < a * te.min - slack) why.push(`短すぎる（元${a}字→${b}字）。話が落ちていないか`);
  if (b > a * te.max + slack * 2) why.push(`長すぎる（元${a}字→${b}字）。原文にない説明を足していないか`);
  const outer = outsideQuotes(plain(out));
  const kana = plain(out).match(OLD_KANA);
  if (kana) why.push(`旧仮名・くり返し記号が残っている（${kana[0]}）`);
  if (cfg.te === "futsu" || cfg.te === "kobun") {
    const w = OLD_WORDS.filter((x) => outer.includes(x));
    if (w.length) why.push(`古い言い方が残っている（${w.join("・")}）`);
  }
  if (cfg.te === "shi") {
    // 詩は言葉を変えない。漢字・カタカナ・記号の並びが、行ごとに同じか（字体の違いは人が見る）
    const mark = (t) => bare(t).replace(/[ぁ-んゝゞー\u4e00-\u9fff々]/g, "");
    if (mark(src) !== mark(out)) why.push("句読点・記号・カタカナが原文と違う。詩の言葉は変えない");
    if (Math.abs(a - b) > 3) why.push(`字数が違う（元${a}字→${b}字）。詩の言葉は変えない`);
    return why;
  }
  const limit = cfg.te === "karui" ? 140 : 100;
  for (const s of outer.split(/(?<=[。！？])/)) {
    const len = s.trim().length;
    if (len > limit) why.push(`${limit}字を超える文がある（「${s.trim().slice(0, 18)}…」${len}字）`);
  }
  if (cfg.te !== "kobun") {
    const q = (t) => (t.match(/「/g) || []).length;
    if (q(src) > q(out) + 1) why.push(`「」の数が減っている（元${q(src)}→${q(out)}）`);
  }
  if (cfg.te !== "kobun" && plain(out).length > 480) why.push(`段落が長い（${plain(out).length}字）。450字までにする`);
  return why;
}

export function punchlineRange(charCount, genre) {
  let r = [12, 16];
  if (charCount <= 5000) r = [3, 5];
  else if (charCount <= 20000) r = [5, 8];
  else if (charCount <= 50000) r = [8, 12];
  else if (charCount <= 100000) r = [10, 15];
  if (/詩|エッセイ/.test(genre)) r = [r[0], r[1] + 2];
  return r;
}

/** 読み仮名を外したときに、本文にそのままあるか */
const has = (body, text) => plain(body).includes(plain(text));

export function checkIchibun(cfg, list, units, [min, max]) {
  const errors = [];
  const byN = new Map(units.map((u) => [u.n, u]));
  if (list.length < min || list.length > max) errors.push(`数が${list.length}個。${min}〜${max}個にする`);
  const seen = new Set();
  const cnt = { 冒頭: 0, ラスト: 0 };
  for (const p of list) {
    const e = (m) => errors.push(`「${p.text.slice(0, 16)}…」: ${m}`);
    const u = byN.get(p.n);
    if (!u) {
      e(`段落の番号 ${p.n} がない`);
      continue;
    }
    if (seen.has(p.n)) e(`同じ段落（${p.n}）から2つ選んでいる`);
    seen.add(p.n);
    if (p.text.length < 10 || p.text.length > 60) e(`${p.text.length}字。10〜60字にする`);
    if (/[（）｜\n]/.test(p.text)) e("かっこ・｜・改行が入っている");
    if (!has(u.readable, p.text)) e("「読みやすく」のその段落に、この字のままでは無い。一字も変えずに写すか、別の文にする");
    if (!has(u.original, p.original)) e("original が、原文のその段落に、この字のままでは無い");
    if (!/とき$/.test(p.situation) || p.situation.length > 32) e(`situation は「〜とき」で終わる10〜28字にする（${p.situation}）`);
    const ex = plain(p.explanation);
    const hk = plain(p.hook);
    if (ex.length < 75 || ex.length > 160) e(`explanation が${ex.length}字。80〜150字にする`);
    const first = ex.split("。")[0].length + 1;
    if (first > 58) e(`explanation の1つめの文が${first}字。50字までにする`);
    if (ex.slice(0, 40).includes(`『${cfg.title}』`)) e("explanation の頭に作品名がある");
    if (!/(です|ます|した|せん)。/.test(p.explanation)) e("explanation を「です・ます」にする");
    if (hk.length < 18 || hk.length > 50) e(`hook が${hk.length}字。20〜45字にする`);
    if (!/。$/.test(p.hook)) e("hook を「。」で終える");
    if (/[？?]/.test(p.hook) || /でしょうか。$/.test(p.hook)) e("hook が問いかけになっている");
    if (plain(p.context_hint).length > 80) e("context_hint が80字を超えている");
    const all = p.explanation + p.hook + p.context_hint + p.situation;
    for (const w of NG_WORDS) if (all.includes(w)) e(`使わない言葉「${w}」がある`);
    if (p.position in cnt) cnt[p.position]++;
  }
  for (const k of Object.keys(cnt)) if (cnt[k] > 1) errors.push(`position「${k}」が${cnt[k]}個。1つまで`);
  if (list.length >= 3) for (const k of ["共感", "驚き", "問い"]) if (!list.some((p) => p.impact_type === k)) errors.push(`impact_type「${k}」が1つもない`);
  return errors;
}

export function checkArasuji(cfg, s, body) {
  const errors = [];
  const n = plain(s.summary).replace(/\s/g, "").length;
  if (n < 180 || n > 390) errors.push(`あらすじが${n}字。180〜380字にする`);
  const m = plain(s.one_line).length;
  if (m < 13 || m > 32) errors.push(`一行の紹介が${m}字。15〜30字にする`);
  if (/。$/.test(s.one_line)) errors.push("一行の紹介の終わりの「。」を外す");
  const whole = loose(body);
  for (const [, q] of plain(s.summary).matchAll(/「([^「」]{6,})」/g)) {
    if (!whole.includes(loose(q).replace(/[。、]$/, ""))) errors.push(`「${q}」が本文にそのままは無い`);
  }
  for (const w of [...NG_WORDS, "を描いた", "を描く", "珠玉", "問いかけ", "だろうか。"]) if ((s.summary + s.one_line).includes(w)) errors.push(`使わない言葉「${w}」がある`);
  if (/(です|ます)。/.test(outsideQuotes(s.summary))) errors.push("あらすじは「だ・である」で書く");
  if (!s.tags.length || s.tags.length > 3) errors.push("札は1〜3個にする");
  for (const t of s.tags) if (!TAGS.includes(t)) errors.push(`札「${t}」は使わない`);
  return errors;
}
