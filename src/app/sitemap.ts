import type { MetadataRoute } from "next";
import { getAllWorks, getAllPunchlines, getAllAuthors, getGenreSummary } from "@/lib/data";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://hitofumi.jp";

  // 静的ページ
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/works`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/authors`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/search`,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/genre`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // ジャンルページ
  const genres = getGenreSummary();
  const genrePages: MetadataRoute.Sitemap = genres.map((g) => ({
    url: `${baseUrl}/genre/${encodeURIComponent(g.genre)}`,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  // 作品ページ
  const works = getAllWorks();
  const workPages: MetadataRoute.Sitemap = works.map((w) => ({
    url: `${baseUrl}/work/${w.work_id}`,
    changeFrequency: "monthly" as const,
    priority: 0.9,
  }));

  // 著者ページ
  const authors = getAllAuthors();
  const authorPages: MetadataRoute.Sitemap = authors.map((a) => ({
    url: `${baseUrl}/author/${encodeURIComponent(a.name)}`,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  // ひとふみページ + 背景解説ページ
  const punchlines = getAllPunchlines();
  const punchlinePages: MetadataRoute.Sitemap = punchlines.flatMap((p) => [
    {
      url: `${baseUrl}/punchline/${p.id}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    },
    {
      url: `${baseUrl}/punchline/${p.id}/explanation`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    },
  ]);

  return [...staticPages, ...genrePages, ...workPages, ...authorPages, ...punchlinePages];
}
