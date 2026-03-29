import { NextResponse } from "next/server";

const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;

// Simple in-memory rate limiting (per Vercel instance)
const rateMap = new Map<string, number[]>();
const RATE_LIMIT = 5; // max requests
const RATE_WINDOW = 60 * 60 * 1000; // per hour

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = rateMap.get(ip)?.filter((t) => now - t < RATE_WINDOW) ?? [];
  if (timestamps.length >= RATE_LIMIT) return true;
  timestamps.push(now);
  rateMap.set(ip, timestamps);
  return false;
}

const CATEGORY_LABELS: Record<string, string> = {
  bug: "🐛 バグ報告",
  feature: "💡 機能リクエスト",
  other: "💬 その他",
};

export async function POST(request: Request) {
  if (!DISCORD_WEBHOOK_URL) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  // Rate limiting by IP
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "送信回数の上限に達しました。しばらく経ってからお試しください。" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const { category, message, userAgent, screenSize, currentPath } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json({ error: "メッセージが空です" }, { status: 400 });
    }

    if (message.length > 2000) {
      return NextResponse.json({ error: "メッセージが長すぎます" }, { status: 400 });
    }

    const label = CATEGORY_LABELS[category] || "💬 その他";

    // Build Discord embed
    const embed = {
      title: label,
      description: message.trim(),
      color: category === "bug" ? 0xff6b6b : category === "feature" ? 0x6c5ce7 : 0x636e72,
      fields: [
        ...(currentPath ? [{ name: "ページ", value: currentPath, inline: true }] : []),
        ...(screenSize ? [{ name: "画面サイズ", value: screenSize, inline: true }] : []),
        ...(userAgent ? [{ name: "端末", value: userAgent.slice(0, 200), inline: false }] : []),
      ],
      timestamp: new Date().toISOString(),
      footer: { text: "ひとふみ フィードバック" },
    };

    const discordRes = await fetch(DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "ひとふみ フィードバック",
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
