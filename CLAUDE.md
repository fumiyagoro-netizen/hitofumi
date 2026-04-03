@AGENTS.md

## 作品追加時の必須ルール

作品を追加・修正する際は、必ず以下を遵守すること。
- readable生成の詳細: `docs/SPEC.md`
- パンチライン生成の詳細: `docs/PUNCHLINE_RULES.md`

### 作品追加の流れ（必ずこの順序で実行）

1. **readable生成**（Claude Sonnet APIで生成。手動・プログラム置換は絶対に不可）
2. **readable品質チェック**（下記参照）
3. **パンチライン生成**（Claude Sonnet APIで生成。手動選定は禁止）
4. `src/lib/data.ts` の imports と works 配列にエントリを追加

### readable生成

- **必ず Claude Sonnet API で行う**（プログラムの単純置換は絶対に不可）
- `scripts/add-work.mjs` パイプラインを使えば自動的にAPIで生成される
- ジャンル・時代に応じたプロンプトが自動選択される（`--genre` で手動指定も可）
- 対応ジャンル: `classic`（古典）, `poetry`（詩）, `meiji`（明治大正）, `essay`（随筆）, `children`（児童文学）, `philosophy`（哲学）, `translation`（翻訳）, `modern`（現代）

### readable品質チェック（出荷前に必ず確認）

以下に1つでも該当する場合は **APIで再生成** すること:
- readable が original と同一（＝未生成）
- readable が original とほぼ同一（差異5%未満）
- 旧仮名遣い・文語体が大量に残存
- readable文字数が original の 80%未満（欠落の疑い）

### パンチライン生成

- **必ず Claude Sonnet API で行う**（手動での選定・編集は禁止）
- readableテキスト全文を入力として渡し、readableテキスト内に実在する文を引用させる
- 生成ルール・プロンプト仕様は `docs/PUNCHLINE_RULES.md` に準拠
- バリデーション: 60字超・10字未満・テキスト内に存在しない引用は自動スキップ
- **超長編（15万字超）は自動的に2段階方式に切り替わる**:
  - 第1段階: テキストをチャンク分割し、各チャンクから候補を8〜10個抽出
  - 第2段階: 全候補からベストを最終選定（多様性を考慮）
  - `add-work.mjs` / `regenerate-all-punchlines.mjs` いずれでも自動対応

### 作品追加コマンド

```bash
# 新規作品追加（readable + パンチライン + メタデータを一括生成）
ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs \
  --url "https://www.aozora.gr.jp/cards/XXXXXX/cardXXX.html" \
  --id work_id \
  --genre classic  # 省略時は自動判定
```

追加後、`src/lib/data.ts` の imports と works 配列にエントリを追加すること。
