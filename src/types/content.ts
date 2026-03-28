/** パンチライン: 心が動く一文 */
export interface Punchline {
  id: string;
  text: string;
  emotion: string;
  situation: string;
  impact_type: "共感" | "驚き" | "問い";
  position: "冒頭" | "序盤" | "中盤" | "終盤" | "ラスト";
  context_hint: string;
  explanation: string;
  hook: string;
  gradient: [string, string];
}

/** セクション: 本文の区切り */
export interface Section {
  section_id: number;
  title: string;
  original: string;
  readable: string;
  punchline_ids: string[];
}

/** 作品データ */
export interface Work {
  work_id: string;
  title: string;
  author: string;
  year: number;
  reading_time_min: number;
  char_count: number;
  one_line: string;
  summary: string;
  punchlines: Punchline[];
  sections: Section[];
  gradient: [string, string];
}

/** フィード用の棚 */
export interface Shelf {
  title: string;
  punchline_ids: string[];
}
