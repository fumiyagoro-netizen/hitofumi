/**
 * sections[].punchline_ids（どのセクションにどのパンチラインがあるか）を、本文から作り直す。
 *
 * リーダーはこの一覧でパンチラインから本文中のセクションへ移動し、セクションごとの ✦ の数も出す。
 * パンチラインを差し替えたあと一覧を直さないと、移動できない・数が合わないパンチラインが出る。
 *
 * 照合は repair-works.mjs の引用チェックと同じ考え方:
 *   1. 空白・改行だけを除いて探す
 *   2. さらにルビ（かな）と「」『』を除いて探す（カードの文はルビを外してある）
 *   3. それでも見つからなければ、文の頭12字・終わり12字で探す（引用が少し整えてある場合）
 *   4. 見つからなければ、いまの一覧での所属を引き継ぐ
 */

const RUBY = /（[ぁ-ゖァ-ヺー・]+）/g;
const toStrict = (s) => s.replace(/\s+/g, "");
const toLoose = (s) => s.replace(RUBY, "").replace(/[\s「」『』]/g, "").replace(/。$/, "");

/** パンチラインの文がセクション内のどこにあるか（照合用に正規化した本文上の位置）。無ければ -1 */
function findIn(section, text) {
  const readable = section.readable || section.original || "";
  const strict = toStrict(readable);
  const loose = toLoose(readable);
  const s = toStrict(text);
  if (s && strict.includes(s)) return { pos: strict.indexOf(s) / Math.max(1, strict.length), how: "strict" };
  const l = toLoose(text);
  if (l && loose.includes(l)) return { pos: loose.indexOf(l) / Math.max(1, loose.length), how: "loose" };
  if (l.length >= 16) {
    for (const part of [l.slice(0, 12), l.slice(-12)]) {
      const i = loose.indexOf(part);
      if (i >= 0) return { pos: i / Math.max(1, loose.length), how: "partial" };
    }
  }
  return null;
}

/**
 * work.sections[].punchline_ids を作り直す（work を書き換える）。
 * 返り値: { changed, unlocated: [id...], kept: [id...] }
 *   unlocated: 本文にも元の一覧にも見つからず、どのセクションにも入れられなかったもの
 *   kept: 本文では見つからず、元の一覧の所属を引き継いだもの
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
  for (const p of work.punchlines) {
    let best = null;
    for (let si = 0; si < work.sections.length; si++) {
      const hit = findIn(work.sections[si], p.text);
      if (!hit) continue;
      // 複数のセクションに同じ文がある場合は、元の所属を優先し、なければ最初のもの
      if (!best || si === oldSection.get(p.id)) best = { si, ...hit };
      if (si === oldSection.get(p.id)) break;
    }
    if (best) {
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
  return { changed, unlocated, kept };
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
