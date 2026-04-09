import Link from "next/link";
import { getAllWorks } from "@/lib/data";

export default function NotFound() {
  const works = getAllWorks().slice(0, 6);

  return (
    <div
      className="min-h-dvh animate-fade-up font-gothic"
      style={{ padding: "80px 24px 48px", maxWidth: 600, margin: "0 auto" }}
    >
      <div style={{ textAlign: "center", marginBottom: 48 }}>
        <div
          style={{
            fontSize: 72,
            fontWeight: 800,
            color: "rgba(255,255,255,0.15)",
            marginBottom: 8,
          }}
        >
          404
        </div>
        <h1
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: "var(--color-text)",
            marginBottom: 12,
          }}
        >
          お探しのページが見つかりません
        </h1>
        <p
          style={{
            fontSize: 14,
            color: "var(--color-muted)",
            lineHeight: 1.7,
          }}
        >
          URLが変更・削除された可能性があります。
          <br />
          以下のリンクからお探しの内容をお試しください。
        </p>
      </div>

      <nav
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          marginBottom: 40,
        }}
      >
        <Link
          href="/"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 20px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "var(--color-accent)",
            fontSize: 15,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          トップページへ
        </Link>
        <Link
          href="/works"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 20px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "var(--color-accent)",
            fontSize: 15,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          作品一覧を見る
        </Link>
        <Link
          href="/search"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 20px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "var(--color-accent)",
            fontSize: 15,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          キーワードで検索
        </Link>
      </nav>

      <div>
        <h2
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: "var(--color-muted)",
            marginBottom: 16,
          }}
        >
          おすすめ作品
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {works.map((w) => (
            <Link
              key={w.work_id}
              href={`/work/${w.work_id}`}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 16px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
                textDecoration: "none",
              }}
            >
              <span style={{ fontSize: 14, color: "var(--color-text)" }}>
                {w.title}
              </span>
              <span style={{ fontSize: 12, color: "var(--color-muted)" }}>
                {w.author}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
