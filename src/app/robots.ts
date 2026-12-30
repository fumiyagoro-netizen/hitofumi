import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // 自分の記録のページ（/history など）はここで止めない。止めると、ページに書いた noindex を読んでもらえない
      disallow: ["/api/", "/data/"],
    },
    sitemap: "https://hitofumi.jp/sitemap.xml",
  };
}
