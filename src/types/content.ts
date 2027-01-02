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

/** 作品ページの、ひと言でいうとどんな話かと、よくある疑問への答え（src/data/answers.json。API を使わず、本文を読んで書いたもの） */
export interface WorkAnswers {
  /** どんな話かに一文で答える。結末は書かない */
  brief: string;
  /** spoiler: 結末にふれる答え。押すまで見せない */
  questions: { q: string; a: string; spoiler?: boolean }[];
  /** 本文の最後の一文（original: 読みやすくと言い回しが違うときの、もとの文）。「結末まで」の中に出す */
  last?: { text: string; original?: string };
  /** 一文の下に出す、だれの・どんな場面の言葉か。解説の初めの文ではそれがわからない一文だけ（一文の id → 文） */
  notes?: Record<string, string>;
  /** 結末の出来事そのものを言っている一文（id）。名言の一覧には並べず、「結末まで」の中に出す */
  inEnding?: string[];
}

/** 作品ページに渡す形（あわせて読みたい作品は題名と著者つき） */
export interface WorkGuideView extends Omit<WorkGuide, "related" | "sources"> {
  related: { work_id: string; title: string; author: string; reading_time_min: number; reason: string }[];
}

/**
 * 一覧・フィード用の軽い作品データ（あらすじと一文の一覧を持たない）。
 * 全作品をまとめて画面に渡すときはこちらを使う。ページが重くなりすぎるため。
 */
export type WorkBrief = Pick<
  WorkMeta,
  "work_id" | "title" | "author" | "year" | "reading_time_min" | "genre" | "one_line"
>;

/** 作品の行（WorkRow）に要る分だけの作品 */
export type WorkRowData = Pick<WorkMeta, "work_id" | "title" | "author" | "reading_time_min">;

/** 本文の読み終わりに出す「ほかの作品」の一覧 */
export interface NextList {
  key: string;
  title: string;
  href: string;
  works: WorkRowData[];
}

/** 一文のページで次々に見せる一文（画面と並べ替えに要る分だけ） */
export interface FeedItem {
  punchline: Pick<Punchline, "id" | "text" | "emotion" | "situation" | "impact_type" | "position"> & {
    /** もとの本文の言い回しを、読みやすく直した文 */
    rewritten?: true;
  };
  work: Pick<WorkMeta, "work_id" | "title" | "author" | "year" | "reading_time_min" | "genre">;
}

/** /data/feed.json の形。作品は一度だけ書き、一文からは番号（w）で指す */
export interface FeedData {
  works: FeedItem["work"][];
  punchlines: (FeedItem["punchline"] & { w: number })[];
}

/**
 * 一文の背景（解説と、ひとこと）。
 * original は、読みやすく直した一文の、もとの文。
 * 書きだしの一文では、original が原文の書きだし、about がどんな作品かの一言になる（hook は空）
 */
export type Haikei = Pick<Punchline, "explanation" | "hook"> & { original?: string; about?: string };

/** トップページに渡すデータ。その日に出す分だけを、サーバーで選んでおく */
export interface HomeData {
  /** この並びを決めた日（dateSeed） */
  day: number;
  /** 今日の一文。先頭が、いちばん上に大きく出すもの */
  today: FeedItem[];
  /** 書きだしの一文 */
  openings: FeedItem[];
  /** テーマのある棚（ハッとする・考えたくなる・クライマックス） */
  shelves: { title: string; items: FeedItem[] }[];
  newWorks: WorkRowData[];
  /** 読む時間の区切り（TIME_TABS）と同じ順 */
  worksByTime: WorkRowData[][];
  authors: { name: string; image?: string; count: number }[];
  genreCounts: Partial<Record<Genre, number>>;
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

/** 作家の一覧の1行 */
export interface AuthorBrief {
  name: string;
  info: AuthorInfo | undefined;
  /** 代表として出す作品の題名（2つまで） */
  titles: string[];
  /** 作品の数 */
  count: number;
}

/** 作品ページに出す書きだし */
export interface WorkOpening {
  /** 書きだしのページの id（<work_id>-opening） */
  id: string;
  text: string;
  /** 読みやすくと違うときだけ */
  original?: string;
  /** 意味（解説の初めの所） */
  note?: string;
}

/** 書きだしの一覧（/openings）のひとまとまり */
export interface OpeningGroup {
  /** ページの中の行き先（#genji など） */
  key: string;
  title: string;
  /** 見出しの下に出す断り */
  note?: string;
  /** original は、読みやすくと違うときだけ。日本語訳の作品では出さない */
  items: { id: string; text: string; original?: string; title: string; author: string }[];
}
