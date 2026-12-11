@AGENTS.md

## 作品追加時の必須ルール

作品を追加・修正する際は、必ず以下を遵守すること。
- readable生成の詳細: `docs/SPEC.md`
- パンチライン生成の詳細: `docs/PUNCHLINE_RULES.md`

### 使用するモデル

- 生成スクリプトはすべて **最新の Claude モデル** を使う（現在は `claude-opus-5-5`）
- モデル指定は `scripts/lib/claude-api.mjs` の `MODEL` 1か所に集約している。モデルを変えるときはここだけを書き換える
- API 呼び出しは同ファイルの `generateText()` を使う。Opus 5.5 は応答の先頭が思考ブロックになるため、`response.content[0].text` で本文を取らないこと
- 旧モデルは廃止されると API がエラーを返す（例: `claude-sonnet-4-20250514` は 2026-06-15 に廃止）

### 作品追加の流れ（必ずこの順序で実行）

1. **readable生成**（Claude APIで自動生成、または手動作成のテキストを提供）
2. **readable品質チェック**（下記参照）
3. **パンチライン生成**（Claude APIで生成。手動選定は禁止）
4. `src/lib/data.ts` の imports と works 配列にエントリを追加

### readable生成

- **方法A（API自動生成）**: `scripts/add-work.mjs` を `--readable` なしで実行。APIで自動生成される
- **方法B（手動提供）**: readableテキストを自分で作成し、`--readable ./my_readable.txt` で渡す。パンチライン等はAPIが自動生成
- いずれの場合もプログラムの単純置換は不可（文学的な品質を保つため）
- ジャンル・時代に応じたプロンプトが自動選択される（`--genre` で手動指定も可）
- 対応ジャンル: `classic`（古典）, `poetry`（詩）, `meiji`（明治大正）, `essay`（随筆）, `children`（児童文学）, `philosophy`（哲学）, `translation`（翻訳）, `modern`（現代）

### readable品質チェック（出荷前に必ず確認）

以下に1つでも該当する場合は **APIで再生成** すること:
- readable が original と同一（＝未生成）
- readable が original とほぼ同一（差異5%未満）
- 旧仮名遣い・文語体が大量に残存
- readable文字数が original の 80%未満（欠落の疑い）
- readable に「補足」「変換メモ」など本文以外の書き込みが混入している（`add-work.mjs` は自動除去するが、手動readableや他スクリプト経由の場合は要確認）

### パンチライン生成

- **必ず Claude API で行う**（手動での選定・編集は禁止）
- readableテキスト全文を入力として渡し、readableテキスト内に実在する文を引用させる
- 生成ルール・プロンプト仕様は `docs/PUNCHLINE_RULES.md` に準拠
- バリデーション: 60字超・10字未満・テキスト内に存在しない引用は自動スキップ
- **超長編（15万字超）は自動的に2段階方式に切り替わる**:
  - 第1段階: テキストをチャンク分割し、各チャンクから候補を8〜10個抽出
  - 第2段階: 全候補からベストを最終選定（多様性を考慮）
  - `add-work.mjs` / `regenerate-all-punchlines.mjs` いずれでも自動対応

### 作品追加コマンド

```bash
# 新規作品追加（全自動: readable + パンチライン + メタデータ + タグを一括生成）
ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs \
  --url "https://www.aozora.gr.jp/cards/XXXXXX/cardXXX.html" \
  --id work_id \
  --genre classic  # 省略時は自動判定

# 手動readableを使用（パンチライン・メタデータ・タグはAPI自動生成）
ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs \
  --url "https://www.aozora.gr.jp/cards/XXXXXX/cardXXX.html" \
  --id work_id \
  --readable ./my_readable.txt

# 発表年・タグを手動指定（APIに頼らず確実に設定）
ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs \
  --original ./original.txt \
  --id work_id \
  --readable ./readable.txt \
  --year 1937 \
  --tags "恋愛,郷愁"
```

#### CLIオプション一覧
| オプション | 説明 |
|---|---|
| `--url <URL>` | 青空文庫カードページURL（`--original`と排他） |
| `--original <パス>` | 手動提供の原文ファイル（青空文庫にない作品用） |
| `--id <ID>` | 作品ID（必須） |
| `--genre <ジャンル>` | ジャンル手動指定（省略時は自動判定） |
| `--readable <パス>` | 手動readableファイル（省略時はAPIで自動生成） |
| `--year <年>` | 発表年を手動指定（省略時: カードページ→API推定の順で取得） |
| `--tags <タグ>` | タグをカンマ区切りで手動指定（省略時: APIで自動生成） |

#### 発表年の取得優先順位
1. `--year` CLI指定（最優先）
2. 青空文庫カードページHTMLから自動抽出
3. Claude APIによるテキストからの推定

#### readableファイルの書式
- プレーンテキスト（UTF-8）
- 先頭2行にタイトル・著者を書くとメタデータ推定精度が向上:
  ```
  たけくらべ
  樋口一葉

  一

  廻れば大門の見返り柳...

  ---

  二

  信如は横町の質屋の...
  ```
- 複数セクションがある場合は `---` 行（前後に改行）で区切る
- Markdownヘッダー（`# タイトル\n...\n---`）が先頭にある場合は自動除去される
- セクション区切りがない場合、APIが自然な章分割を自動判定

追加後、`src/lib/data.ts` の imports と works 配列にエントリを追加すること。
