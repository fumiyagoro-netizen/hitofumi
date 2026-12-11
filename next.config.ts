import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-XSS-Protection", value: "1; mode=block" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  // 開発中に、同じWi-Fiのスマホから開発サーバーを開けるようにする（公開サイトには影響しない）
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  async redirects() {
    return [
      // 「山越え」(chumon) は『注文の多い料理店』(chumonno) と同じ本文の重複だったため削除した。古いリンクは chumonno へ送る
      { source: "/work/chumon/:path*", destination: "/work/chumonno/:path*", permanent: true },
      { source: "/punchline/:id(chumon-\\d+)/:path*", destination: "/work/chumonno", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/fonts/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // 公開サイトでのみ長くキャッシュする（開発中は名前の変わらないファイルが古いまま残るため）
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source: "/_next/static/(.*)",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
          ]
        : []),
      {
        source: "/(.*\\.(?:png|jpg|jpeg|gif|webp|avif|ico|svg))",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
