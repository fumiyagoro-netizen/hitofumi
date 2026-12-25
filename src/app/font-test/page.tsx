import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function FontTestPage() {
  const sampleText =
    "母の考えでは、夫が侍であるから、弓矢の神の八幡へ、こうやって是非ない願をかけたら、よもや聴かれぬ道理はなかろうと一図に思いつめている。";

  const fonts = [
    { label: "Shippori Mincho（現在）", var: "var(--font-mincho), serif", type: "card" },
    { label: "Klee One（教科書体風）", var: "var(--font-klee), cursive", type: "card" },
    { label: "Zen Maru Gothic（丸ゴ）", var: "var(--font-zen-maru), sans-serif", type: "card" },
    { label: "M PLUS Rounded 1c", var: "var(--font-mplus-rounded), sans-serif", type: "card" },
    { label: "Murecho（モダン）", var: "var(--font-murecho), sans-serif", type: "card" },
  ];

  const gradients = [
    "linear-gradient(135deg, #E84393, #B53471)",
    "linear-gradient(135deg, #0984E3, #0652DD)",
    "linear-gradient(135deg, #00B894, #009432)",
    "linear-gradient(135deg, #E17055, #D63031)",
    "linear-gradient(135deg, #6C5CE7, #4834D4)",
  ];

  return (
    <div style={{ padding: "20px 16px 80px", background: "#131316", minHeight: "100vh" }}>
      <h1 style={{ color: "#fff", fontSize: 20, marginBottom: 8, fontFamily: "sans-serif" }}>
        フォント比較
      </h1>
      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 13, marginBottom: 24, fontFamily: "sans-serif" }}>
        パンチラインカード + UIテキスト
      </p>

      {/* Card comparisons */}
      {fonts.map((f, i) => (
        <div
          key={f.label}
          style={{
            background: gradients[i],
            borderRadius: 16,
            padding: "28px 24px 20px",
            marginBottom: 16,
          }}
        >
          <div
            style={{
              fontFamily: f.var,
              fontSize: 22,
              fontWeight: 700,
              color: "#fff",
              lineHeight: 1.75,
              marginBottom: 14,
            }}
          >
            {sampleText}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: "sans-serif", fontSize: 11, color: "rgba(255,255,255,0.5)" }}>
              夏目漱石『夢十夜』
            </span>
            <span
              style={{
                fontFamily: "monospace",
                fontSize: 10,
                color: "rgba(255,255,255,0.8)",
                background: "rgba(0,0,0,0.3)",
                padding: "3px 10px",
                borderRadius: 8,
              }}
            >
              {f.label}
            </span>
          </div>
        </div>
      ))}

      {/* UI text comparisons */}
      <h2 style={{ color: "#fff", fontSize: 18, margin: "32px 0 16px", fontFamily: "sans-serif" }}>
        UI テキスト比較
      </h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {fonts.map((f) => (
          <div
            key={f.label + "-ui"}
            style={{
              background: "#1e1e22",
              borderRadius: 12,
              padding: "16px 20px",
              minWidth: 170,
            }}
          >
            <div
              style={{
                fontFamily: f.var,
                fontSize: 17,
                fontWeight: 500,
                color: "#fff",
                marginBottom: 6,
              }}
            >
              続きを読む
            </div>
            <div
              style={{
                fontFamily: f.var,
                fontSize: 14,
                color: "rgba(255,255,255,0.6)",
                marginBottom: 4,
              }}
            >
              今日のひとふみ
            </div>
            <div
              style={{
                fontFamily: f.var,
                fontSize: 12,
                color: "rgba(255,255,255,0.5)",
                marginBottom: 8,
              }}
            >
              ひとふみ？
            </div>
            <div
              style={{
                fontFamily: "monospace",
                fontSize: 9,
                color: "rgba(255,255,255,0.3)",
              }}
            >
              {f.label}
            </div>
          </div>
        ))}
      </div>

      {/* Reading body text comparison */}
      <h2 style={{ color: "#fff", fontSize: 18, margin: "32px 0 16px", fontFamily: "sans-serif" }}>
        本文（読書ビュー）比較
      </h2>
      {fonts.map((f) => (
        <div
          key={f.label + "-body"}
          style={{
            background: "#1a1a1e",
            borderRadius: 12,
            padding: "20px",
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontFamily: "monospace",
              fontSize: 9,
              color: "rgba(255,255,255,0.35)",
              marginBottom: 10,
            }}
          >
            {f.label}
          </div>
          <div
            style={{
              fontFamily: f.var,
              fontSize: 16,
              fontWeight: 400,
              color: "rgba(255,255,255,0.88)",
              lineHeight: 1.9,
            }}
          >
            どの天皇様の御代だったか、女御（にょご＝天皇の妃）とか更衣（こうい＝女御より低い身分の妃）とか言われる後宮がおおぜいいた中に、最上の貴族出身ではないが深い御愛寵を得ている人がいた。最初から自分こそはという自信と、親兄弟の勢力に頼む所があって宮中に入った女御たちからは失敬な女としてねたまれた。
          </div>
        </div>
      ))}
    </div>
  );
}
