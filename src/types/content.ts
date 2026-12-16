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

/** セクション: 本文の区切り */
export interface Section {
  section_id: number;
  title: string;
  original: string;
  readable: string;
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
}

/** 作品データ（読書ページ用） */
export interface Work extends WorkMeta {
  sections: Section[];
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
