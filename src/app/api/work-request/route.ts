import { NextResponse } from "next/server";

// ご意見（/api/feedback）と同じ送り先。値は Vercel の設定にだけ置き、コードには書かない
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;

// Simple in-memory rate limiting (per Vercel instance)
const rateMap = new Map<string, number[]>();
const RATE_LIMIT = 5;
const RATE_WINDOW = 60 * 60 * 1000; // per hour

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = rateMap.get(ip)?.filter((t) => now - t < RATE_WINDOW) ?? [];
  if (timestamps.length >= RATE_LIMIT) return true;
  timestamps.push(now);
  rateMap.set(ip, timestamps);
  return false;
}

export async function POST(request: Request) {
  if (!DISCORD_WEBHOOK_URL) {
    console.error("DISCORD_WEBHOOK_URL is not set");
    return NextResponse.json({ error: "送信に失敗しました" }, { status: 500 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "送信回数の上限に達しました。しばらく経ってからお試しください。" },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const { authorName, workTitle, note } = body;

    if (
      (!authorName || typeof authorName !== "string" || !authorName.trim()) &&
      (!workTitle || typeof workTitle !== "string" || !workTitle.trim())
    ) {
      return NextResponse.json({ error: "作家名または作品名を入力してください" }, { status: 400 });
    }

    const fields = [
      ...(authorName?.trim() ? [{ name: "作家名", value: authorName.trim(), inline: true }] : []),
      ...(workTitle?.trim() ? [{ name: "作品名", value: workTitle.trim(), inline: true }] : []),
      ...(note?.trim() ? [{ name: "備考", value: note.trim().slice(0, 500), inline: false }] : []),
    ];

    const embed = {
      title: "📚 作品追加リクエスト",
      color: 0x00b894,
      fields,
      timestamp: new Date().toISOString(),
      footer: { text: "ひとふみ 作品追加リクエスト" },
    };

    const discordRes = await fetch(DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "ひとふみ 作品追加リクエスト",
        embeds: [embed],
      }),
    });

    if (!discordRes.ok) {
      console.error("Discord webhook failed:", discordRes.status, await discordRes.text());
      return NextResponse.json({ error: "送信に失敗しました" }, { status: 502 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "送信に失敗しました" }, { status: 500 });
  }
}
