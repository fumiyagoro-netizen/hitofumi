# ひとふみ サービス仕様書

> **一文から始まる読書体験**
> https://hitofumi.jp

最終更新: 2026-04-01

---

## 目次

1. [サービス概要](#1-サービス概要)
2. [技術スタック](#2-技術スタック)
3. [ディレクトリ構成](#3-ディレクトリ構成)
4. [データモデル](#4-データモデル)
5. [データレイヤー](#5-データレイヤー)
6. [ユーザーデータ・ストレージ](#6-ユーザーデータストレージ)
7. [レコメンドエンジン](#7-レコメンドエンジン)
8. [ページ・ルーティング](#8-ページルーティング)
9. [主要コンポーネント](#9-主要コンポーネント)
10. [読書モード](#10-読書モード)
11. [テキスト処理](#11-テキスト処理)
12. [スタイリング・テーマ](#12-スタイリングテーマ)
13. [PWA・Service Worker](#13-pwaservice-worker)
14. [OGP画像生成](#14-ogp画像生成)
15. [デプロイ・インフラ](#15-デプロイインフラ)
16. [コンテンツ運用ルール](#16-コンテンツ運用ルール)
    - [16.8 作品追加手順](#168-作品追加手順)
    - [16.9 作家データ管理](#169-作家データ管理)

---

## 1. サービス概要

### コンセプト

「ひとふみ」は、日本の名作文学から心に刺さる一文（＝ひとふみ）を切り出し、そこから作品全文の読書体験へとつなげるPWAアプリ。

### ターゲット

- 古典文学に馴染みのない若年層（10代〜30代）
- 「何を読んでいいかわからない」読書初心者
- 名作を手軽にスマホで読みたい人

### 提供価値

- 名作文学の**パンチライン（ひとふみ）**から作品を発見
- 原文と**読みやすい版**の切替で、古典を現代人でも自然に読める
- 付箋・進捗管理・統計で読書習慣を支援

---

## 2. 技術スタック

| カテゴリ | 技術 | バージョン |
|---------|------|-----------|
| フレームワーク | Next.js (App Router) | 16.2.1 |
| 言語 | TypeScript | 5.x |
| UIライブラリ | React | 19.2.4 |
| スタイリング | Tailwind CSS | 4.x |
| フォント | Shippori Mincho（明朝）/ Zen Kaku Gothic New（ゴシック）| Google Fonts |
| 状態管理 | React Context（UserDataContext）| — |
| ストレージ | localStorage（ブラウザ） | — |
| PWA | Service Worker | — |
| ホスティング | Vercel | — |
| ドメイン | hitofumi.jp（ムームードメイン）| — |
| AI生成 | Claude API（readable生成用）| Sonnet |

---

## 3. ディレクトリ構成

```
hitofumi/
├── public/
│   ├── manifest.json          # PWAマニフェスト
│   ├── sw.js                  # Service Worker
│   ├── icon-192.png           # アプリアイコン
│   ├── icon-512.png
│   └── clear-cache.html       # キャッシュクリア用ページ
├── src/
│   ├── app/                   # Next.js App Router（ページ）
│   │   ├── layout.tsx         # ルートレイアウト
│   │   ├── page.tsx           # ホーム（/）
│   │   ├── globals.css        # グローバルCSS・テーマ変数
│   │   ├── punchline/[id]/    # ひとふみ詳細
│   │   ├── work/[id]/         # 作品詳細・読書
│   │   ├── works/             # 作品一覧
│   │   ├── authors/           # 著者一覧
│   │   ├── search/            # 検索
│   │   ├── favorites/         # お気に入り
│   │   ├── history/           # 閲覧履歴
│   │   ├── stats/             # 読書統計
│   │   └── api/feedback/      # フィードバックAPI
│   ├── components/            # 再利用コンポーネント
│   ├── contexts/              # React Context
│   │   └── UserDataContext.tsx
│   ├── lib/                   # ビジネスロジック
│   │   ├── data.ts            # データ取得・棚生成
│   │   ├── storage.ts         # localStorage操作
│   │   ├── recommend.ts       # レコメンドロジック
│   │   ├── ruby.tsx           # ルビ処理
│   │   ├── highlight.tsx      # 付箋ハイライト処理
│   │   └── shuffle.ts         # シャッフル（日替わり・ランダム）
│   ├── types/
│   │   └── content.ts         # 型定義
│   └── data/works/            # 作品JSONデータ（70ファイル）
├── docs/
│   └── SPEC.md                # 本仕様書
├── vercel.json                # リダイレクト設定
├── next.config.ts
├── tsconfig.json
└── package.json
```

---

## 4. データモデル

### 4.1 型定義（`src/types/content.ts`）

#### Punchline（ひとふみ）

```typescript
interface Punchline {
  id: string;                    // 例: "kokoro-001"
  text: string;                  // 引用テキスト
  emotion: string;               // 感情（例: "切なさ"、"希望"）
  situation: string;             // 状況（例: "失われてからようやく気づいたとき"）
  impact_type: "共感" | "驚き" | "問い";
  position: "冒頭" | "序盤" | "中盤" | "後半" | "終盤" | "ラスト" | "ラスト直前" | "ラスト手前";
  context_hint: string;          // 作品内での文脈説明
  explanation: string;           // カジュアルな解説（若年層向け）
  hook: string;                  // 読みたくなるフック文
  gradient: [string, string];    // カード表示用グラデーション
  tags?: string[];               // テーマタグ（オプション）
}
```

#### Section（セクション）

```typescript
interface Section {
  section_id: number;            // 連番
  title: string;                 // セクションタイトル
  original: string;              // 原文テキスト
  readable: string;              // 読みやすい版テキスト
  punchline_ids: string[];       // 関連ひとふみID
}
```

#### WorkMeta（作品メタデータ・軽量版）

```typescript
interface WorkMeta {
  work_id: string;               // 例: "kokoro"
  title: string;                 // 作品名
  author: string;                // 著者名
  year: number;                  // 発表年
  reading_time_min: number;      // 読了目安（分）
  char_count: number;            // 文字数
  one_line: string;              // 一行キャッチコピー
  summary: string;               // あらすじ・紹介文
  punchlines: Punchline[];
  gradient: [string, string];
}
```

#### Work（作品フルデータ）

```typescript
interface Work extends WorkMeta {
  sections: Section[];           // 読書ページ専用
}
```

### 4.2 データの分離設計

| 用途 | 型 | 関数 | sectionsの有無 |
|------|---|------|--------------|
| 一覧・カード・棚表示 | `WorkMeta` | `getAllWorks()`, `getWork()` | なし（軽量） |
| 読書ページ | `Work` | `getWorkFull()` | あり（フルデータ） |

**理由**: 全作品のsectionsを含めると合計データが巨大（数十MB）になり、Vercelの ISR ページサイズ上限に抵触するため、読書ページ以外ではsectionsを除外。

---

## 5. データレイヤー

### 5.1 主要関数（`src/lib/data.ts`）

| 関数 | 戻り値 | 用途 |
|------|--------|------|
| `getAllWorks()` | `WorkMeta[]` | 全作品メタデータ |
| `getWorkFull(workId)` | `Work \| undefined` | sections付きフルデータ（読書ページ用） |
| `getWork(workId)` | `WorkMeta \| undefined` | 単一作品メタデータ |
| `getPunchline(id)` | `Punchline & { work: WorkMeta }` | 単一ひとふみ（作品情報付き） |
| `getAllPunchlines()` | `(Punchline & { work: WorkMeta })[]` | 全ひとふみ |
| `getAdjacentPunchlines(id)` | `{ prev, next }` | フィード順の前後ひとふみ |
| `getSiblingPunchlines(id, workId)` | `(Punchline & { work })[]` | 同一作品の他ひとふみ |
| `getRandomPunchlines(excludeId, count)` | `(Punchline & { work })[]` | ランダムひとふみ |
| `getWorksByAuthor()` | `{ author, works }[]` | 著者別グループ（作品数順） |
| `getOpeningSentences()` | `(Punchline & { work })[]` | 各作品の書き出し一文 |
| `getPunchlinesByTag(tag)` | `(Punchline & { work })[]` | タグ別フィルタ |
| `getAutoShelves()` | `AutoShelf[]` | 自動生成棚 |

### 5.2 タグ解決ロジック

```
JSONに明示的tags → そのまま使用
tags未定義 → impact_type / position から自動生成:
  "驚き"  → "ハッとする"
  "問い"  → "考えたくなる"
  "共感"  → "共感"
  position が終盤系 → "クライマックス"
```

### 5.3 棚定義

| 棚名 | タグ | 内容 |
|------|------|------|
| 今日のひとふみ | null（全件） | 日替わりシャッフル |
| ハッとするひとふみ | ハッとする | 驚き系 |
| 考えたくなるひとふみ | 考えたくなる | 問い系 |
| クライマックスのひとふみ | クライマックス | 終盤の名文 |

### 5.4 シャッフル（`src/lib/shuffle.ts`）

| 関数 | ロジック | 用途 |
|------|---------|------|
| `seededShuffle(arr, seed)` | 日付ベースのLCG乱数 | 棚の日替わり表示（全ユーザー同一順） |
| `randomShuffle(arr)` | Fisher-Yates | 「他の作品を読む」等 |

---

## 6. ユーザーデータ・ストレージ

### 6.1 localStorageスキーマ（`src/lib/storage.ts`）

プレフィックス: `hitofumi:`

| キー | 型 | 説明 | 上限 |
|------|---|------|------|
| `favorites` | `string[]` | お気に入りひとふみID | 無制限 |
| `history` | `HistoryEntry[]` | 閲覧履歴 | 200件 |
| `readWorks` | `string[]` | 読書開始済み作品ID | 無制限 |
| `readingProgress` | `ReadingProgress[]` | 作品別の読書進捗 | 無制限 |
| `bookmarks` | `Bookmark[]` | 付箋（テキストハイライト） | 500件 |
| `dwellTime` | `Record<string, number>` | ひとふみ別滞在時間（ms） | 無制限 |

### 6.2 読書進捗データ

```typescript
interface ReadingProgress {
  workId: string;
  page: number;              // 現在ページ（0始まり）
  totalPages: number;        // 総ページ数
  direction: "horizontal" | "vertical";
  sectionIndex?: number;     // 横読み時のセクション位置
  scrollRatio?: number;      // 0〜1の進捗率
  updatedAt: number;         // タイムスタンプ
}
```

### 6.3 付箋データ

```typescript
interface Bookmark {
  id: string;                // "bm_{timestamp}_{random}"
  workId: string;
  sectionIndex: number;
  charOffset: number;        // セクション内の文字位置
  excerpt: string;           // 引用テキスト
  note: string;              // ユーザーのメモ
  createdAt: number;
}
```

### 6.4 進捗保存の仕組み

PWA環境での信頼性を確保するため、複数のイベントで保存：

| イベント | タイミング |
|---------|-----------|
| `scroll` | スクロール停止後500ms（デバウンス） |
| `visibilitychange` → hidden | アプリバックグラウンド化時 |
| `pagehide` | ページ離脱時 |
| `beforeunload` | ブラウザ閉じる時 |
| 定期保存 | 5秒間隔 |

### 6.5 iOSモメンタムスクロール対策

```
アプリ切替時:
1. visibilitychange="hidden" → confirmedRatioRef（最後のユーザー操作位置）を保存
2. visibilitychange="visible" → 現在位置とのdriftを計算
3. drift > 2% → 保存位置に復元
```

---

## 7. レコメンドエンジン

### 7.1 パーソナライズレコメンド（`getPersonalizedRecommendations`）

**スコアリング:**

| 要素 | 加点 |
|------|------|
| お気に入りと同じ感情 | +3 |
| お気に入りと同じimpact_type | +2 |
| お気に入りと同じ著者 | +2 |
| 未閲覧のひとふみ | +1 |
| 未読の作品 | +1 |
| ランダムジッター | +0〜0.5 |

**重複制限**: 同一作品から最大2つ

### 7.2 関連作品（`getRelatedWorks`）

| 要素 | 加点 |
|------|------|
| 同一著者 | +5 |
| 近い時代（±10年） | +3 |
| 近い読書時間（±10分） | +1 |
| 未読作品 | +2 |
| ランダムジッター | +0〜1.5 |

### 7.3 続きを読む（`getContinueReading`）

```
条件: scrollRatio >= 1% かつ < 95%
表示: 進捗バー付きで表示
```

---

## 8. ページ・ルーティング

| パス | コンポーネント | 説明 |
|------|-------------|------|
| `/` | `HomeView` | ホーム（棚・レコメンド・続きを読む） |
| `/punchline/[id]` | `PunchlineView` | ひとふみ全画面表示 |
| `/punchline/[id]/explanation` | `ExplanationView` | ひとふみ解説 |
| `/punchline/-/opengraph-image` | 画像生成 | OGP画像（動的生成） |
| `/work/[id]` | `WorkSummaryView` | 作品概要・ひとふみ一覧 |
| `/work/[id]/read` | `ReadingView` | 読書モード |
| `/works` | 作品一覧 | 全作品（著者別ソート） |
| `/authors` | 著者一覧 | 著者グループ・作品数表示 |
| `/search` | `SearchView` | 全文検索 |
| `/favorites` | `FavoritesView` | お気に入り一覧 |
| `/history` | `HistoryView` | 閲覧履歴 |
| `/stats` | `StatsView` | 読書統計・活動ヒートマップ |
| `/api/feedback` | POST API | フィードバック送信 |

---

## 9. 主要コンポーネント

### 9.1 HomeView

- スティッキーヘッダー（統計・検索・お気に入り・履歴アイコン）
- ヒーローひとふみ（日替わり）
- 「続きを読む」棚（進捗バー付き）
- パーソナライズレコメンド
- タグ別ひとふみ棚（日替わりシャッフル）
- 書き出し棚
- 作品・著者棚
- フィードバックモーダル

### 9.2 PunchlineView

- 全画面グラデーションカード
- 左右スワイプナビゲーション（閾値: 80px）
- お気に入りトグル
- シェアモーダル
- タグバッジ
- 作品ページ・解説ページへの導線

### 9.3 ReadingView

- 横読み（スクロール）/ 縦読み（ページめくり）切替
- フォントサイズ調整（14px〜24px、2px刻み）
- 「読みやすく」トグル（原文 ↔ 現代語）
  - readableが空の作品ではボタン非表示
  - readableが空の場合はoriginalにフォールバック
- 付箋モード（テキストタップで付箋作成）
- 進捗保存（複数イベント対応）
- 読了後の関連作品表示

### 9.4 VerticalReader

- 横方向ページめくり（右→左）
- スワイプ/ドラッグジェスチャー（閾値: 50px）
- キーボード操作（矢印キー）
- プログレスバー（タッチ操作対応）
  - 下部24pxパディング（iOS誤タッチ防止）
- 読了オーバーレイ（関連作品・読書ストリーク）

### 9.5 BookCover

グラデーション背景に以下のビジュアルエフェクトを重ねた装丁コンポーネント:
- ノイズテクスチャ
- 左上の光沢（箔押し風）
- 下部の暗がり（テキストコントラスト用）
- インク飛沫パターン（和風）
- 背表紙の影
- ページ端のハイライト

サイズプリセット: `sm`(44×60) / `md`(110×160) / `lg`(全幅) / `shelf`(140×100)

### 9.6 ShareModal / ShareCard

- Canvas APIで1080×1080画像を生成
- Web Share API対応（フォールバック: クリップボードコピー）
- PNG画像ダウンロード
- 画像内容: グラデーション背景・引用符・ひとふみテキスト・著者名・「ひとふみ」ウォーターマーク

### 9.7 BookmarkPanel

- 付箋一覧表示
- メモの編集・削除
- 付箋箇所へのジャンプ
- テキスト内のハイライト表示

---

## 10. 読書モード

### 10.1 横読みモード（スクロール）

| 項目 | 内容 |
|------|------|
| 方式 | 縦スクロール |
| 進捗追跡 | `scrollRatio`（0〜1） |
| 保存タイミング | スクロール停止後500ms + 5秒定期 + ページ離脱時 |
| iOS対策 | モメンタムスクロールのdrift検出・復元（閾値2%） |
| 復元 | リロード時にscrollRatio位置へスクロール |

### 10.2 縦読みモード（ページめくり）

| 項目 | 内容 |
|------|------|
| 方式 | 横方向ページめくり（電子書籍風） |
| 進捗追跡 | ページ番号（0始まり） |
| 操作 | スワイプ（左右）/ 矢印キー / プログレスバー |
| ページ計算 | ResizeObserverで動的計測 |
| 切替時 | フォントサイズ・readable変更時にプロポーショナル調整 |

### 10.3 「読みやすく」切替

| 状態 | 表示テキスト |
|------|------------|
| OFF | `section.original`（原文） |
| ON | `section.readable`（現代語版） |
| ON かつ readableが空 | `section.original`にフォールバック |

readableテキストが1セクションも存在しない作品では「読みやすく」ボタンを非表示。

### 10.4 付箋機能

1. 付箋ボタンをタップ → 付箋モードON
2. テキスト上の任意の箇所をタップ
3. 引用テキスト抽出 → メモ入力 → 保存
4. 保存済み付箋は黄色ハイライトで表示
5. 付箋パネルから一覧・編集・ジャンプ可能

---

## 11. テキスト処理

### 11.1 ルビ処理（`src/lib/ruby.tsx`）

```
入力: "漢字（かんじ）" → <ruby>漢字<rt>かんじ</rt></ruby>
```

行単位で分割し、各行にルビ変換を適用。

### 11.2 付箋ハイライト（`src/lib/highlight.tsx`）

- ルビ記号を除去してマッチング
- 文字オフセットからハイライト範囲を計算
- 黄色背景 + 付箋アイコンでオーバーレイ

### 11.3 readableテキスト生成ルール

#### 基本理念

readableは「解説」でも「要約」でもなく**「作品そのもの」**である。現代の読者がスムーズに読める日本語にしつつ、原文の語り口・勢い・文体を保持し、意味を変えない。

#### 文章量の目安

- 原文の**80%〜120%**の文章量を維持すること
- 大幅な省略・大幅な加筆は禁止

#### 文体の一貫性

- セクション分割で処理する際、前セクションの末尾を次のプロンプトに渡して文体の一貫性を保つ

#### 変えてよいもの

- 旧仮名遣い → 新仮名遣い（ゐ→い、ゑ→え等）
- 旧字体 → 新字体
- 難解な漢語・古語 → 現代の自然な表現
- ルビ記号（（ ））→ 除去
- フォーマット記号（［＃...］）→ 除去
- 文語表現 → 口語寄りに

#### 変えてはいけないもの

- 段落構造・改行 → 完全保持
- 文学的・詩的表現 → 現代でも通じるものはそのまま
- 哲学用語・専門用語 → そのまま残し、周囲を平易に
- 著者の声・文体 → 保持（「やさしく書き直す」のではない）
- 固有名詞（人名・地名・作品名）
- 詩のリズム・韻律・改行
- 会話文の口調

#### ルビ（ふりがな）付与

- 中学3年生までに習わない漢字・熟語にはルビを振る（形式: 漢字（ふりがな）。中学3年生までに習う常用漢字にはルビ不要）

---

## 12. スタイリング・テーマ

### 12.1 カラーパレット

| 変数 | 値 | 用途 |
|------|---|------|
| `--color-bg` | `#131316` | 背景 |
| `--color-text` | `#F0EDE8` | テキスト |
| `--color-accent` | `#A29BFE` | アクセント（紫） |
| `--color-accent-green` | `#00CEC9` | アクセント（シアン） |
| `--color-muted` | `rgba(255,255,255,0.4)` | 薄いテキスト |
| `--color-subtle` | `rgba(255,255,255,0.06)` | 境界線・背景 |

### 12.2 フォント

| 用途 | フォント | 変数 |
|------|---------|------|
| 文学テキスト・引用 | Shippori Mincho（明朝体） | `--font-mincho` |
| UI・ナビゲーション | Zen Kaku Gothic New（ゴシック体）| `--font-gothic` |

### 12.3 アニメーション

| 名前 | 内容 | 時間 |
|------|------|------|
| `fadeUp` | 下からスライド + フェードイン | 0.5s |
| `fadeIn` | フェードインのみ | 0.4s |
| `float` | 上下に浮遊 | 3s（ループ） |
| `slideRight` | 右スライド + フェード | 0.4s |
| `slideUp` | 下からスライドアップ | 0.3s |

---

## 13. PWA・Service Worker

### 13.1 マニフェスト（`manifest.json`）

```json
{
  "name": "ひとふみ — 一文から始まる読書体験",
  "short_name": "ひとふみ",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#0B0B0D",
  "theme_color": "#0B0B0D"
}
```

### 13.2 キャッシュ戦略（`sw.js`）

| リソース | 戦略 |
|---------|------|
| HTML（ナビゲーション） | Network-first → キャッシュフォールバック |
| JSONデータ | Cache-first（静的作品データ） |
| JS/CSS/フォント | Cache-first |
| Next.jsビルド（`_next/static`） | Cache-first（イミュータブル） |
| APIルート | Network-only |

キャッシュバージョン: `hitofumi-v3`
旧キャッシュは `activate` イベントで自動削除。

### 13.3 インストールプロンプト

以下の条件を満たすとPWAインストール案内を表示:
- お気に入り追加
- 付箋保存
- 作品を読書開始
- 閲覧履歴10件以上

### 13.4 キャッシュクリアページ

`/clear-cache.html` — Service Worker登録解除 + キャッシュ削除（localStorage保持）

---

## 14. OGP画像生成

### パス

`/punchline/[id]/opengraph-image`（Next.js動的ルート）

### 出力

1200×630px PNG

### 内容

- グラデーション背景（ひとふみのgradient）
- 開き引用符（明朝体・薄く）
- ひとふみテキスト（中央・太字36〜48px）
- 著者名・作品名
- 「ひとふみ」ブランディング（右下）
- 放射状のグロー効果

---

## 15. デプロイ・インフラ

### 15.1 ホスティング

- **プラットフォーム**: Vercel
- **本番ドメイン**: hitofumi.jp
- **SSL証明書**: Let's Encrypt（Vercel自動発行・自動更新、90日有効）

### 15.2 DNS設定（ムームードメイン）

| 種別 | サブドメイン | 値 |
|------|------------|---|
| A | （空） | `76.76.21.21` |
| CNAME | www | `cname.vercel-dns.com` |

### 15.3 リダイレクト（`vercel.json`）

```json
{
  "redirects": [{
    "source": "/:path*",
    "has": [{ "type": "host", "value": "hitofumi.vercel.app" }],
    "destination": "https://hitofumi.jp/:path*",
    "permanent": true
  }]
}
```

### 15.4 デプロイ手順

```bash
npx vercel --prod
```

---

## 16. コンテンツ運用ルール

### 16.1 作品データ仕様

| フィールド | 必須 | 説明 |
|-----------|------|------|
| `work_id` | ○ | 英数字のスラッグ |
| `title` | ○ | 作品名 |
| `author` | ○ | 著者名（表記統一に注意） |
| `year` | ○ | 発表年 |
| `reading_time_min` | ○ | `char_count / 400` で算出 |
| `char_count` | ○ | 原文の総文字数（空白除く） |
| `one_line` | ○ | 一行キャッチコピー |
| `summary` | ○ | あらすじ・紹介文 |
| `gradient` | ○ | `[色1, 色2]` CSSカラー |
| `genre` | ○ | ジャンル（後述の16.7参照） |
| `tags` | - | テーマタグ配列（後述の16.7参照） |
| `punchlines` | ○ | ひとふみ配列 |
| `sections` | ○ | セクション配列（original + readable） |

### 16.2 読書時間の算出基準

```
reading_time_min = max(1, round(char_count / 400))
```

- 基準速度: 400字/分（日本語黙読の一般的な下限値）

### 16.3 テキスト取得ソース

- **日本語作品**: 青空文庫（www.aozora.gr.jp）
- **エンコーディング**: Shift_JIS → UTF-8（`iconv`で変換）
- **HTMLパース**: `<div class="main_text">` 〜 `<div class="bibliographical_information">` を抽出
- **ルビ**: `<ruby>/<rt>/<rp>` タグを処理
- **外字画像**: `<img alt="...">` のalt属性を使用

### 16.4 著作権基準

- 著者の死後70年経過 = パブリックドメイン（日本著作権法）
- 翻訳作品: **原著者**と**訳者**の双方の著作権切れが必要

### 16.5 readable生成ルール

#### 基本方針

readableは「解説」でも「要約」でもなく**「作品そのもの」**である。現代の読者がスムーズに読める日本語にする。原文の語り口や勢いは保持し、意味を変えない。原文の**80%〜120%**の文章量を維持すること。

#### 変換レベル

| 項目 | 変換内容 | 例 |
|------|---------|-----|
| 旧仮名遣い | 現代仮名遣いに | ゐ→い、ゑ→え、をり→おり |
| 旧字体 | 新字体に | 處→処、國→国、學→学 |
| 文語表現 | 口語寄りに | ～なり→～である、～せり→～した |
| 難読表現 | 現代語に言い換え | 筆を執る→ペンを取る、端書→葉書 |
| 漢語の送り仮名 | 読みやすく | 打ち明けない→打ち明かさない |
| カタカナ古語 | 現代表記に | ソレカラ→それから |
| 青空文庫注記 | 除去 | ［＃...］を削除 |

#### ルビ（ふりがな）付与

- 中学3年生までに習わない漢字・熟語にはルビを振る（形式: 漢字（ふりがな）。中学3年生までに習う常用漢字にはルビ不要）

#### 変換してはいけないもの

- 固有名詞（人名・地名・作品名）
- 時代背景を示す用語（藩、奉行所、攘夷等）
- 詩のリズム・韻律・改行
- 作者固有の語り口・ユーモア
- 会話文の口調

#### 文体の一貫性

- セクション分割で処理する際、前セクションの末尾を次のプロンプトに渡して文体の一貫性を保つ

#### 生成手順

1. **必ずClaude APIで変換する**（プログラムの単純置換は不十分）
2. セクション単位で処理（1セクション≤5,000字を推奨）
3. 5,000字超のセクションは段落区切りでチャンク分割
4. 各チャンクごとにAPIで変換 → 結合
5. 生成後は即座にJSONに書き込み（中断対策）
6. タイムアウト対策: 1チャンクずつ逐次処理、リトライ付き

#### 品質チェック

以下に1つでも該当する場合はAPIで再生成すること:

- **readableがoriginalとほぼ同一**（文字の差異が5%未満）
- **旧仮名遣いが残っている**（ゐ、ゑ、〜ふ等）
- **文語体がそのまま**（〜なり、〜べし、〜たり等が大量に残存）
- **readable文字数がoriginalの80%未満**（欠落の疑い）

#### APIプロンプト（ジャンル別）

readable生成には **必ず Claude Sonnet API** を使用する。ジャンル・時代に応じて専用プロンプトを自動選択する（`add-work.mjs --genre` で手動指定も可）。

| ジャンルキー | 対象 | 重点ポイント |
|-------------|------|-------------|
| `classic` | 古典の現代語訳（源氏物語等） | 宮廷用語の注釈、敬語簡略化、和歌保持 |
| `poetry` | 詩・韻文 | リズム・韻律・改行の最大限保持 |
| `meiji` | 明治・大正の文学（〜1926年） | 旧仮名・旧字体変換、文語→口語 |
| `essay` | 随筆・評論 | 論理構造保持、専門用語の注釈 |
| `children` | 児童文学 | 温かみ・語り口の保持 |
| `philosophy` | 哲学・思想 | 概念の正確さ最優先、用語注釈 |
| `translation` | 翻訳文学 | 翻訳体の自然化、外国文化の注釈 |
| `modern` | 昭和以降の現代文学（デフォルト） | 文語→口語、難読漢字にふりがな |

自動判定ルール: 著者名に「訳」→ classic、タイトルに「詩」「歌」→ poetry、年代〜1926 → meiji、それ以外 → modern

### 16.6 ひとふみピックアップルール

詳細は [docs/PUNCHLINE_RULES.md](./PUNCHLINE_RULES.md) を参照。要点のみ記載。

#### 作品あたりの目安数（文字数段階制）

| 文字数 | 目安数 |
|--------|--------|
| 〜5,000字 | 3〜5個 |
| 5,001〜20,000字 | 5〜8個 |
| 20,001〜50,000字 | 8〜12個 |
| 50,001〜100,000字 | 10〜15個 |
| 100,001字〜 | 12〜16個 |

- **詩・エッセイ**: 上限寄り（+1〜2個）
- ひとふみの推奨文字数: 20〜60字（下限10字、上限60字）
- 必須条件: 一文で心が動く / 作品の本質に関わる / 固有の表現
- 分布: 序盤・中盤・終盤バランスよく、impact_type（共感・驚き・問い）を混ぜる

### 16.7 ジャンル・テーマタグ

#### genre（形式タグ — 必須・1つ）

型定義: `"小説" | "童話" | "エッセイ" | "評論・思想" | "詩" | "戯曲"`

| ジャンル | 対象 | UIカラー |
|---------|------|---------|
| 小説 | 長短編小説全般 | #74B9FF（青） |
| 童話 | 児童文学・寓話 | #FDCB6E（黄） |
| エッセイ | 随筆・紀行文・回想 | #55EFC4（緑） |
| 評論・思想 | 哲学・批評・講演・思想書 | #A29BFE（紫） |
| 詩 | 詩・韻文 | #FD79A8（桃） |
| 戯曲 | 劇・台本 | #FF9F43（橙） |

#### tags（テーマタグ — 任意・複数可）

自由文字列。現在使用中のタグ:

| タグ | 用途 |
|------|------|
| ミステリー | 推理・探偵もの |
| 怪奇・幻想 | 超自然・幻想的要素 |
| 恋愛 | 恋愛が主題または重要要素 |
| 風刺 | 社会風刺・ユーモア |
| 哲学 | 哲学的問いが中心 |
| 自然 | 自然描写・自然思想 |
| 青春 | 成長・若者の葛藤 |
| 社会 | 社会問題・階級・労働 |
| 科学 | 科学的テーマ |

#### タグ付与基準

- `genre` は作品の**形式**で判断する（内容ではなく「何として書かれたか」）
- `tags` は作品の**主題・雰囲気**で判断する。1〜3個を目安に付与
- 全ての作品にtagsが必要なわけではない。明確なテーマがない場合は省略可
- 新規タグの追加は自由だが、既存タグで表現できる場合はそちらを使う

### 16.8 作品追加手順

新規作品をひとふみに追加する際は、以下の手順とルールに従うこと。

#### 手順

1. **原文テキスト取得**
   - 青空文庫のHTMLファイルをダウンロード
   - `HTMLParser` で `<div class="main_text">` を抽出（`<rt>/<rp>` はstrip）
   - 文字数カウント（空白除く）でchar_countを確定

2. **セクション分割（原文ベース）**
   - **必ず原文テキストをプログラムで分割してセクションを構築する**
   - 小説・エッセイ: 章・段落の区切りで分割
   - 詩集: 詩篇ごとに分割し、テーマでグルーピング
   - **⚠️ APIにセクション生成を任せてはならない**（トークン制限で抜粋のみになる）

3. **readable生成**
   - **必ず Claude Sonnet API で生成する**（プログラムの単純置換は不可）
   - セクションごとにreadable（現代語版）を生成
   - 1セクションずつ処理し、前セクション末尾を渡して文体の一貫性を保つ
   - ジャンル別プロンプトが自動選択される（`--genre` で手動指定も可）
   - 中学3年生までに習わない漢字・熟語にはルビを振る（形式: 漢字（ふりがな）。中学3年生までに習う常用漢字にはルビ不要）

4. **ひとふみ（パンチライン）生成**
   - **必ず Claude Sonnet API で生成する**（手動選定は不可。PUNCHLINE_RULES.md に従う）
   - readableテキスト全文を渡し、readable内に実在する文を正確に引用させる
   - 超長編（15万字超）は自動的に2段階方式（チャンク分割→候補抽出→最終選定）
   - バリデーション: 60字超・10字未満・テキスト内に存在しない引用は自動スキップ
   - 生成後、各パンチラインを対応するセクションの `punchline_ids` にマッピング

5. **メタデータ設定**
   - `genre`: 形式で判断（16.7参照）
   - `tags`: テーマタグ付与（1〜3個目安）
   - `reading_time_min`: `max(1, round(char_count / 400))`
   - `gradient`: 作品の雰囲気に合った暗めの2色
   - `one_line`, `summary`: Claude APIで生成

6. **作家情報の登録**（新規作家の場合）
   - `src/data/authors.json` にエントリを追加（詳細は下記「作家データ管理」参照）
   - 既存作家の新作品を追加する場合、このステップはスキップ可

7. **data.tsへの登録**
   - `src/lib/data.ts` にimport文と配列への追加

8. **バリデーション（必須）**
   ```bash
   node scripts/validate-works.mjs [work_id]
   ```

9. **ビルド・デプロイ**
   ```bash
   npm run build && npx vercel --prod
   ```

#### バリデーションチェック項目

| チェック項目 | 基準 | レベル |
|------------|------|--------|
| セクション全文カバー率 | ≥80%（`original合計字数 / char_count`） | エラー |
| readable量 | ≥original量の50% | エラー |
| パンチライン数 | PUNCHLINE_RULES.mdの段階制に準拠 | 警告 |
| 冒頭ポジション | 1個以下 | エラー |
| ラストポジション | 1個以下 | エラー |
| 必須フィールド | punchline・section全項目 | エラー |

#### 禁止事項

- **Claude APIにJSON全体の一括生成を任せない** — セクションが抜粋のみになる原因
- **セクションのoriginalを省略・要約しない** — 読書機能で全文表示が必要
- **バリデーション未実行でデプロイしない**

### 16.9 作家データ管理

作家ページ (`/author/[name]`) は `generateStaticParams` により、作品を持つ全作家について自動的にSSG生成される。**作品JSONの `author` フィールドに書いた名前がそのまま作家ページのURLとなる**ため、作家名の表記は全作品で統一すること。

#### データ構造

作家マスターデータは `src/data/authors.json` で管理する。

```json
{
  "作家名（作品JSONのauthorと完全一致）": {
    "name_kana": "ひらがな読み（五十音ソートに使用）",
    "birth_year": 1867,
    "death_year": 1916,
    "image": "/authors/ファイル名.png",
    "description": "100〜200字程度の紹介文"
  }
}
```

#### フィールド仕様

| フィールド | 必須 | 説明 |
|-----------|------|------|
| `name_kana` | 必須 | ひらがなフルネーム。著者一覧の五十音ソート・検索に使用 |
| `birth_year` | 必須 | 生年（西暦） |
| `death_year` | 必須 | 没年（西暦）。存命の場合は0 |
| `image` | 任意 | 作家画像パス。省略時はフォールバックアイコン表示 |
| `description` | 必須 | 作家紹介文。作家ページ・一覧カードで表示 |

#### 新規作家追加時のチェックリスト

1. **`authors.json` にエントリを追加** — キーは作品JSONの `author` と完全一致させる
2. **画像がある場合**: 200x200px以下のPNGを `public/authors/` に配置し、`image` フィールドにパスを記載
3. **画像がない場合**: `image` フィールドを省略（`AuthorImage` コンポーネントが自動的にフォールバックアイコンを表示）
4. **`name_kana`** を正確に記載（五十音順での正しいソートに必要）

#### 作家ページの自動生成の仕組み

- `src/app/author/[name]/page.tsx` の `generateStaticParams()` は `getAllAuthors()` から全作家名を取得
- **`generateStaticParams` ではパラメータを `encodeURIComponent` しない**（Next.jsが内部で自動エンコードする。二重エンコードするとVercelで404になる）
- 作家ページは作品データから作家を自動抽出するため、**`authors.json` に登録がなくても作品があればページ自体は生成される**（ただし紹介文・画像・五十音ソートが機能しない）
- `authors.json` 未登録の作家がいる場合、著者一覧では名前のみ表示され、名前順ソートは漢字コード順になる

#### 禁止事項

- **作品JSONの `author` と `authors.json` のキーを不一致にしない** — ページは生成されるが作家情報が表示されない
- **`generateStaticParams` で `encodeURIComponent` を使わない** — Vercel本番で404になる
- **画像ファイル名に日本語を使わない** — ローマ字の苗字（例: `natume.png`, `akutagawa.png`）を使う

### 16.10 現在のコンテンツ規模

| 項目 | 数値 |
|------|------|
| 作品数 | 82 |
| ひとふみ数 | 約730 |
| 著者数 | 30+ |
| 総文字数 | 約760万字 |

---

## 付録: 開発コマンド

```bash
# 開発サーバー
npm run dev

# 本番ビルド
npm run build

# 本番サーバー
npm start

# リント
npm run lint

# デプロイ（Vercel本番）
npx vercel --prod

# スリープ防止（長時間作業時）
caffeinate -d -i -s &

# 作品バリデーション（追加時に必ず実行）
node scripts/validate-works.mjs           # 全作品
node scripts/validate-works.mjs [work_id] # 指定作品のみ

# 青空文庫テキスト取得
curl -s "URL" | iconv -f SHIFT_JIS -t UTF-8 > output.html

# readable一括再生成
ANTHROPIC_API_KEY=sk-... node scripts/regenerate-readable.mjs

# 全作品のパンチライン再生成
ANTHROPIC_API_KEY=sk-... node scripts/regenerate-all-punchlines.mjs
```
