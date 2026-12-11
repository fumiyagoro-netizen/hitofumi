/**
 * 青空文庫の XHTML から本文のテキストを取り出す（add-work.mjs などで使う）。
 * ルビは「漢字（かな）」の形にし、外字は文字に直し、注記は外す。
 */
import { resolveAozoraNotes } from "./aozora-notes.mjs";

/** 外字の注記を文字に直し、改ページ・底本との違いなどの注記を外す（scripts/lib/aozora-notes.mjs） */
export function cleanAozoraNotes(text) {
  const { text: out, unknown } = resolveAozoraNotes(text);
  if (unknown.length) console.warn(`  ⚠️ 文字が決められない外字の注記が ${unknown.length} 件残っています: ${[...new Set(unknown)].slice(0, 5).join(" ")}`);
  return out;
}

/** HTML からテキストを抽出（ルビを 漢字（かな） 形式に変換） */
export function htmlToText(html) {
  let text = html;

  // Shift_JIS / EUC-JP のメタ情報は既にデコード済みの前提

  // 外字の画像は代替テキスト（※(「木＋無」、第3水準1-86-12) など）に置き換え、あとで文字に直す。
  // ルビの親字が外字のこともあるので、ルビより先に置き換える
  text = text.replace(/<img[^>]*>/gi, (m) => {
    const alt = (m.match(/\balt="([^"]*)"/i) || [])[1] || "";
    return /gaiji/i.test(m) || alt.startsWith("※") ? alt : "";
  });

  // <ruby> タグ内のルビを処理: <ruby><rb>漢字</rb><rp>(</rp><rt>かな</rt><rp>)</rp></ruby>
  // パターン1: <ruby>漢字<rp>(</rp><rt>かな</rt><rp>)</rp></ruby>
  text = text.replace(/<ruby[^>]*>(.*?)<\/ruby>/gis, (match, inner) => {
    // rb の中身（またはテキスト直書き）
    const rbMatch = inner.match(/<rb[^>]*>(.*?)<\/rb>/is);
    const rtMatch = inner.match(/<rt[^>]*>(.*?)<\/rt>/is);
    if (rtMatch) {
      const base = (rbMatch ? rbMatch[1] : inner.replace(/<rp[^>]*>.*?<\/rp>/gis, "").replace(/<rt[^>]*>.*?<\/rt>/is, "")).replace(/<[^>]+>/g, "").trim();
      const ruby = rtMatch[1].replace(/<[^>]+>/g, "").trim();
      if (base && ruby) return `${base}（${ruby}）`;
      if (base) return base;
    }
    return inner.replace(/<[^>]+>/g, "");
  });

  // 青空文庫独自のルビ記法: ｜漢字《かな》 → 漢字（かな）
  text = text.replace(/[｜|]([^《]+)《([^》]+)》/g, "$1（$2）");
  // ルビ記法（先頭パイプなし）: 漢字《かな》
  text = text.replace(/([一-龥々]+)《([^》]+)》/g, "$1（$2）");

  // <br> → 改行
  text = text.replace(/<br\s*\/?>/gi, "\n");
  // <p> → 改行
  text = text.replace(/<\/p>/gi, "\n");
  // <div> 閉じ → 改行
  text = text.replace(/<\/div>/gi, "\n");

  // 残りの HTML タグを除去
  text = text.replace(/<[^>]+>/g, "");

  // HTML エンティティをデコード
  text = text.replace(/&lt;/g, "<");
  text = text.replace(/&gt;/g, ">");
  text = text.replace(/&amp;/g, "&");
  text = text.replace(/&quot;/g, '"');
  text = text.replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
  text = text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(parseInt(code)));
  text = text.replace(/&nbsp;/g, " ");

  // 連続する空行を2つまでに制限
  text = text.replace(/\n{3,}/g, "\n\n");
  // 行頭末の空白を整理
  text = text.split("\n").map((l) => l.trim()).join("\n");
  // 先頭末尾の空白
  text = text.trim();

  return text;
}
