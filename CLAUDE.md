@AGENTS.md

## 直す前に読む文書

- サイトの作り・データ・公開のしかた: `docs/SPEC.md`（先に「壊してはいけないこと」と「よくある直し方」）
- いまある作品の文を直す・書き足す: `docs/WRITING.md`。**API を使わず、Claude が本文を読んで自分で書く**（読みやすく・一文・解説・作品ページの文、どれも）
- 作りや決まりを変えたら、**同じ回で文書も直し**、`node scripts/check-docs.mjs` を流す

## 作品追加時の必須ルール

新しい作品を追加する際は、必ず以下を遵守すること。「Claude API で作る」は、新しい作品を足すときの決まり。
- readable生成の詳細: `docs/SPEC.md`
- パンチライン生成の詳細: `docs/PUNCHLINE_RULES.md`

### 使用するモデル

- 生成スクリプトはすべて **最新の Claude モデル** を使う（現在は `claude-opus-5-6`）
- モデル指定は `scripts/lib/claude-api.mjs` の `MODEL` 1か所に集約している。モデルを変えるときはここだけを書き換える
- API 呼び出しは同ファイルの `generateText()` を使う。Opus 5.5 以降は応答の先頭が思考ブロックになるため、`response.content[0].text` で本文を取らないこと
- 旧モデルは廃止されると API がエラーを返す（例: `claude-sonnet-4-20250514` は 2026-06-15 に廃止）

### 作品追加の流れ（必ずこの順序で実行。くわしくは `docs/SPEC.md` §16.5〜16.8）

1. **原文を取り込む** … `node scripts/add-work.mjs toru --id <id> --url <青空文庫のカード>`
2. **原文を読んで、`.drafts/tsuika/<id>/config.json` を書く** … 題・作者・発表年・ジャンル・章の区切りと題・直し方（`te`）。API に推測させない
3. **段落を分け、readable（「読みやすく」）を作る** … `wakeru`・`yomi`
4. **一文（パンチライン）を選ぶ** … `ichibun`。必ず Claude API で行う（手で選ぶ・直すのは禁止）
5. **あらすじ・一行の紹介・札を作り、組み立てる** … `arasuji`・`kumu`
6. **別の人が、原文と並べて読んで点検する**（意味の取り違え・落ち・足しすぎ・読み仮名）
7. **作品ページの読みもの（読みどころ・書き出し・答えなど）を書き、`kumu --write` と `src/lib/data.ts` で登録する**

```bash
# 3〜5 を続けて行う（できている段は飛ばす。作り直すときは --yarinaosu）
ANTHROPIC_API_KEY=sk-... node scripts/add-work.mjs zenbu --id work_id
```

- 依頼の文は `scripts/lib/work-prompts.mjs`、返ってきたものの検査は `scripts/lib/work-checks.mjs` の1か所ずつ。決まりを変えるときは、文書とこの2つをそろえて直す
- 決まりに外れたものは、手で直さず、理由を添えて API に頼み直す（スクリプトが自動で行う）
- 手で作った readable を使うときは `yomi --readable <ファイル>`。プログラムの単純置換で作ったものは不可

### readable の品質チェック（出荷前に必ず確認）

- original と同一・ほぼ同一（差異5%未満）なら作り直す。**ただし、もともと新字・新仮名でやさしい作品（`te: karui`）は、差がなくてよい**
- 旧仮名遣い・文語体が残っていない
- 段落ごとの字数が、原文の80%未満・145%超でない（古文 `te: kobun` は、主語と説明を補うため260%まで）
- 450字を超える段落がない
- 「補足」「変換メモ」など、本文以外の書き込みが混入していない

追加後、`src/lib/data.ts` の imports と works 配列にエントリを追加すること。
