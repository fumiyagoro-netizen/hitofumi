# ひとふみ

日本の名作を、心に残る一文から読みはじめられるサイトです。全文を無料で読めて、原文と「読みやすく」（いまの言葉に直した文）を切りかえられます。

https://hitofumi.jp

## まず読む文書

| 知りたいこと | 文書 |
|---|---|
| サイトが何をしているか。直す前に、壊してはいけないこと | [docs/SPEC.md](docs/SPEC.md) |
| ページの作りを直す、足す | [docs/SPEC.md](docs/SPEC.md) の2章（壊してはいけないこと）と3章（よくある直し方） |
| いまある作品の文（読みやすく・解説・作品ページ）を直す、書き足す | [docs/WRITING.md](docs/WRITING.md) |
| 新しい作品を足す | [docs/SPEC.md](docs/SPEC.md) の「作品の追加」、[docs/PUNCHLINE_RULES.md](docs/PUNCHLINE_RULES.md) |
| Claude が毎回守ること | [CLAUDE.md](CLAUDE.md) |

## 手元で動かす

```bash
npm install
```

```bash
npm run dev
```

http://localhost:3000 で開きます。Next.js は 16 です。前の版と書き方が違う所があるので、コードを書く前に `node_modules/next/dist/docs/` の案内を読みます。ページなら `01-app/03-api-reference/03-file-conventions/page.md`、構造化データなら `01-app/02-guides/json-ld.md` です。

ご意見と作品のリクエストを送る所を試すときだけ、`.env.local` に `DISCORD_WEBHOOK_URL` が要ります。ほかは、何も設定しなくても動きます。

## 中身のありか

- `src/app/` ページ
- `src/components/` 部品
- `src/lib/` データの読み出し、本文の表示、読者の記録
- `src/data/` 作品の本文、一文、作品ページの文章
- `scripts/` 作品を足す道具と、公開の前の点検
- `public/` アイコン、作家の画像、電波がないときのしくみ（`sw.js`）

## 公開

`main` に送ると、Vercel が組み立てて公開します。送る前の点検は、仕様書の「確かめと公開」にあります。
