/**
 * sections[].punchline_ids（どのセクションにどのパンチラインがあるか）を、本文から作り直す。
 *
 * リーダーはこの一覧でパンチラインから本文中のセクションへ移動し、セクションごとの ✦ の数も出す。
 * パンチラインを差し替えたあと一覧を直さないと、移動できない・数が合わないパンチラインが出る。
 *
 * 照合は repair-works.mjs の引用チェックと同じ考え方で、上の段から順に全セクションを探し、
 * いちばん上の段で見つかったセクションに入れる（ある章の頭12字の一致より、別の章の文全体の一致を優先する）:
 *   1. readable で、文全体を探す（空白・改行を除いて。見つからなければさらにルビ（かな）と「」『』を除いて）
 *   2. original で 1 と同じに探す
 *   3. readable → original で、文の頭12字・終わり12字で探す（引用が少し整えてある場合）
 *   4. 見つからなければ、いまの一覧での所属を引き継ぐ
 * 同じ段で同じ文が2つ以上のセクションにある場合（手紙を先に覗き見る場面など）は、いまの所属を優先し、
 * なければ最初のセクションにする。リーダーも作品の中で最初に見つかった所に印をつけるので、それと揃う。
 */

const RUBY = /（[ぁ-ゖァ-ヺー・]+）/g;
/** ルビの親字を決める｜（src/lib/ruby.tsx の「｜親字（よみ）」）。照合では除く */
const RUBY_MARK = /｜(?=[^｜（）\n]{1,20}（[ぁ-んァ-ヶー、・]+）)/g;
const toStrict = (s) => s.replace(RUBY_MARK, "").replace(/\s+/g, "");
const toLoose = (s) => s.replace(RUBY_MARK, "").replace(RUBY, "").replace(/[\s「」『』]/g, "").replace(/。$/, "");

const LEVELS = [
  ["readable:strict", "readable:loose"],
  ["original:strict", "original:loose"],
  ["readable:partial"],
  ["original:partial"],
];

/** パンチラインの文が、セクションのその段で見つかる位置（0〜1）。無ければ null */
function findAt(section, text, level) {
  const [field, how] = level.split(":");
  const body = section[field] || "";
  if (!body) return null;
  if (how === "strict") {
    const b = toStrict(body), s = toStrict(text);
    return s && b.includes(s) ? b.indexOf(s) / Math.max(1, b.length) : null;
  }
  const b = toLoose(body), l = toLoose(text);
  if (how === "loose") return l && b.includes(l) ? b.indexOf(l) / Math.max(1, b.length) : null;
  if (l.length < 16) return null;
  for (const part of [l.slice(0, 12), l.slice(-12)]) {
    const i = b.indexOf(part);
    if (i >= 0) return i / Math.max(1, b.length);
  }
  return null;
}

/** パンチラインがどのセクションのどこにあるか。{ si, pos, how } または null */
export function locatePunchline(work, text, preferSi) {
  for (const tier of LEVELS) {
    let best = null;
    for (let si = 0; si < work.sections.length; si++) {
      let hit = null;
      for (const level of tier) {
        const pos = findAt(work.sections[si], text, level);
        if (pos !== null) { hit = { si, pos, how: level }; break; }
      }
      if (!hit) continue;
      // 同じ段で複数のセクションに同じ文がある場合は、元の所属を優先し、なければ最初のもの
      if (!best || si === preferSi) best = hit;
      if (si === preferSi) break;
    }
    if (best) return best;
  }
  return null;
}

/**
 * work.sections[].punchline_ids を作り直す（work を書き換える）。
 * 返り値: { changed, unlocated: [id...], kept: [id...], partial: [id...], fromOriginal: [id...] }
 *   unlocated: 本文にも元の一覧にも見つからず、どのセクションにも入れられなかったもの
 *   kept: 本文では見つからず、元の一覧の所属を引き継いだもの
 *   partial: 文の頭か終わり12字でしか見つからなかったもの（引用が本文とずれている）
 *   fromOriginal: readable には無く、original で見つかったもの
 */
export function syncPunchlineIds(work) {
  const before = JSON.stringify(work.sections.map((s) => s.punchline_ids || []));
  const oldSection = new Map();
  work.sections.forEach((s, si) => {
    for (const id of s.punchline_ids || []) if (!oldSection.has(id)) oldSection.set(id, si);
  });

  const placed = work.sections.map(() => []);
  const unlocated = [];
  const kept = [];
  const partial = [];
  const fromOriginal = [];
  for (const p of work.punchlines) {
    const best = locatePunchline(work, p.text, oldSection.get(p.id));
    if (best) {
      if (best.how.endsWith(":partial")) partial.push(p.id);
      else if (best.how.startsWith("original:")) fromOriginal.push(p.id);
      placed[best.si].push({ id: p.id, pos: best.pos });
    } else if (oldSection.has(p.id)) {
      placed[oldSection.get(p.id)].push({ id: p.id, pos: 2 });
      kept.push(p.id);
    } else {
      unlocated.push(p.id);
    }
  }

  work.sections.forEach((s, si) => {
    s.punchline_ids = placed[si].sort((a, b) => a.pos - b.pos || a.id.localeCompare(b.id)).map((x) => x.id);
  });
  const changed = JSON.stringify(work.sections.map((s) => s.punchline_ids)) !== before;
  return { changed, unlocated, kept, partial, fromOriginal };
}

/** 一覧と実際のパンチラインのずれを数える（書き換えない） */
export function checkPunchlineIds(work) {
  const ids = new Set(work.punchlines.map((p) => p.id));
  const listed = work.sections.flatMap((s) => s.punchline_ids || []);
  const listedSet = new Set(listed);
  return {
    stale: listed.filter((id) => !ids.has(id)),
    missing: [...ids].filter((id) => !listedSet.has(id)),
    duplicated: listed.filter((id, i) => listed.indexOf(id) !== i),
  };
}
