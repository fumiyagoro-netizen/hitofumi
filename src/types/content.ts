/** 作品ジャンル */
export type Genre = "小説" | "童話" | "エッセイ" | "評論・思想" | "詩・短歌・俳句" | "戯曲";

/** パンチライン: 心が動く一文 */
export interface Punchline {
  id: string;
  text: string;
  emotion: string;
  situation: string;
  impact_type: "共感" | "驚き" | "問い";
  position: "冒頭" | "序盤" | "中盤" | "後半" | "終盤" | "ラスト" | "ラスト直前" | "ラスト手前";
  context_hint: string;
  explanation: string;
  hook: string;
  gradient: [string, string];
  /** テーマタグ（棚のフィルタに使用。未設定の場合はimpact_type/positionから自動生成） */
  tags?: string[];
}

/** 「読みやすく」の長い段落を分けた記録。分ける前に付けた栞・付箋の行の番号を読み替えるのに使う */
export interface ReadableSplit {
  /** 分けた本文を公開した時刻（ミリ秒）。これより前に付けたものだけ読み替える */
  at: number;
  /** 分けて増えた行の番号（いまの本文での行。小さい順） */
  lines: number[];
}

/** セクション: 本文の区切り */
export interface Section {
  section_id: number;
  title: string;
  original: string;
  readable: string;
  readable_split?: ReadableSplit;
  punchline_ids: string[];
}

/** 作品メタデータ（sectionsなし — 一覧・フィード用） */
export interface WorkMeta {
  work_id: string;
  title: string;
  author: string;
  year: number;
  reading_time_min: number;
  char_count: number;
  one_line: string;
  summary: string;
  punchlines: Punchline[];
  gradient: [string, string];
  genre: Genre;
  tags?: string[];
  /** 本文を途中までしか載せていない作品だけが持つ。until は「〜まで」の形 */
  partial?: { until: string; url: string };
}

/** 作品データ（読書ページ用） */
export interface Work extends WorkMeta {
  sections: Section[];
}

/**
 * 作品ページに書き足す読みどころ（API を使わず、本文を全部読んで書いたもの。src/data/guides/<work_id>.json）。
 * 作品データとは別のファイルに置き、作品ページだけが読む。
 * 一覧・読む画面・一文のページには渡さない。
 */
export interface WorkGuide {
  work_id: string;
  /** 主な登場人物（詩・評論など、人物のない作品では持たない） */
  characters?: { name: string; note: string }[];
  /** 結末まで（ネタバレ）。段落ごと。物語でない作品では持たない */
  ending?: string[];
  highlights: { title: string; body: string }[];
  /** 書かれた時代と背景。段落ごと */
  background: string[];
  related: { work_id: string; reason: string }[];
  /** 確かめた資料（画面には出さない） */
  sources?: string[];
}

/** 作品ページに渡す形（あわせて読みたい作品は題名と著者つき） */
export interface WorkGuideView extends Omit<WorkGuide, "related" | "sources"> {
  related: { work_id: string; title: string; author: string; reading_time_min: number; reason: string }[];
}

/**
 * 一覧・フィード用の軽い作品データ（あらすじと一文の一覧を持たない）。
 * 全作品をまとめて画面に渡すときはこちらを使う。ページが重くなりすぎるため。
 */
export type WorkBrief = Omit<WorkMeta, "summary" | "punchlines">;

/** 一覧・フィード用の軽い一文（一文の背景・フック・場面の説明を持たない） */
export type PunchlineBrief = Omit<Punchline, "explanation" | "hook" | "context_hint">;

/** 作品つきの軽い一文 */
export type PunchlineBriefWithWork = PunchlineBrief & { work: WorkBrief };

/** 一文のページで次々に見せる一文（画面と並べ替えに要る分だけ） */
export interface FeedItem {
  punchline: Pick<Punchline, "id" | "text" | "emotion" | "situation" | "impact_type" | "position">;
  work: Pick<WorkMeta, "work_id" | "title" | "author" | "year" | "reading_time_min">;
}

/** /data/feed.json の形。作品は一度だけ書き、一文からは番号（w）で指す */
export interface FeedData {
  works: FeedItem["work"][];
  punchlines: (FeedItem["punchline"] & { w: number })[];
}

/**
 * 一文の背景（解説と、ひとこと）。
 * 書きだしの一文では、original が原文の書きだし、explanation がどんな作品かの一言になる（hook は空）
 */
export type Haikei = Pick<Punchline, "explanation" | "hook"> & { original?: string };

/** トップの一文の棚（軽いデータ） */
export interface BriefShelf {
  title: string;
  punchlines: PunchlineBriefWithWork[];
}

/** フィード用の棚 */
export interface Shelf {
  title: string;
  punchline_ids: string[];
}

/** パンチラインの属性から自動生成される棚定義 */
export interface AutoShelf {
  title: string;
  punchlines: (Punchline & { work: WorkMeta })[];
}

/** 作家情報 */
export interface AuthorInfo {
  name_kana: string;
  birth_year: number;
  death_year: number;
  description: string;
  image?: string;
}
