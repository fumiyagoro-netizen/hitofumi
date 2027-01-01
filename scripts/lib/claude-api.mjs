/**
 * 生成スクリプト共通の Claude API 呼び出し。
 * モデルを変えるときはここの MODEL だけを書き換える。
 */

// 最新の Opus を使う（2026-12 時点）
export const MODEL = "claude-opus-5-6";

// Opus 5.5 以降は思考が常時オン（無効化できない）。思考分も max_tokens に含まれるため下限を設ける
const MIN_MAX_TOKENS = 16000;
const EFFORT = "medium";

/**
 * メッセージを送り、応答のテキスト部分だけを返す。
 * 応答の先頭は思考ブロックになるため、content[0] ではなく text ブロックを集める。
 * schema を渡すと、その形の JSON が文字列で返る（読むときは generateJson を使う）。
 *
 * @param {import("@anthropic-ai/sdk").default} client
 * @param {{ system?: string | Array<object>, messages: Array<{role: string, content: string}>, maxTokens?: number, schema?: object }} params
 */
export async function generateText(client, { system, messages, maxTokens = 4096, schema }) {
  // 長い出力（max_tokens が約2万を超える）は SDK が非ストリーミングを拒むため、常にストリーミングで受け取る
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: Math.max(maxTokens, MIN_MAX_TOKENS),
    output_config: { effort: EFFORT, ...(schema ? { format: { type: "json_schema", schema } } : {}) },
    // 安全分類器に断られた場合、サーバー側で別モデルに自動フォールバック
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    ...(system ? { system } : {}),
    messages,
  });
  const response = await stream.finalMessage();
  if (response.stop_reason === "refusal") {
    throw new Error(`モデルが応答を拒否しました (${response.stop_details?.category ?? "unknown"})`);
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("max_tokens に達し出力が途中で切れました");
  }
  if (response.stop_reason === "schema_enforcement_failed") {
    throw new Error("決めた形の JSON になりませんでした");
  }
  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
  if (!text) throw new Error("テキスト応答が空です");
  return text;
}

/**
 * 決めた形の JSON を受け取る。途中で切れた・形が崩れたなど、送り直せば直りうるものは2回まで送り直す。
 * 認証・残高・依頼の形の誤り（400・401・403）は、送り直しても直らないのでそのまま止める。
 */
export async function generateJson(client, params) {
  for (let attempt = 0; ; attempt++) {
    try {
      const text = await generateText(client, params);
      // まれに、1字だけ文字化け（U+FFFD）して届く。送り直せば直る
      if (text.includes("\uFFFD")) throw new Error("文字化けした字がまじりました");
      return JSON.parse(text);
    } catch (e) {
      if ([400, 401, 403].includes(e.status) || attempt >= 2) throw e;
      console.log(`    [!] 送り直します（${e.message.split("\n")[0].slice(0, 120)}）`);
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
    }
  }
}

/**
 * モデルが本文の後ろに付け足すメタ情報（「**補足**」「**変換メモ**」等）を除去する。
 * 既存の readable にはこの種の見出しが1件も無いため、見つかった位置以降を切り捨てる。
 */
export function stripMetaNotes(text) {
  const m = text.match(/\n(?:-{3,}[ \t]*\n+)?[ \t]*\*\*(?:補足|変換メモ|注釈|用語解説|語注|リライトメモ)[^\n]*\*\*/);
  if (!m) return text;
  console.log(`    [!] 本文末尾のメタ情報（${m[0].trim().split("\n").pop()}以降）を除去`);
  return text.slice(0, m.index).trimEnd();
}

/**
 * モデルが本文に書き足す「## セクション名」の見出しを除去する。
 * セクション名はサイト側で付けた名前で原文には無く、リーダーが画面上部に別途表示するため重複になる。
 * 長いセクションはチャンクごとに生成するので、途中にも出ることがある。
 * 「## 犬牽（いぬひき）」のように読み仮名が付く場合も対象にする。
 */
export function stripSectionHeading(text, sectionTitle) {
  const title = (sectionTitle || "").trim();
  if (!title) return text;
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`(^|\\n)##[ \\t]+${escaped}(?:（[ぁ-ゖー]+）)?[ \\t]*(?:\\n|$)\\n?`, "g"), "$1");
}
