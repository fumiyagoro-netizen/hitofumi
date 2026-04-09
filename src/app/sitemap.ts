import type { MetadataRoute } from "next";
import { statSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { getAllWorks, getAllPunchlines, getAllAuthors, getGenreSummary } from "@/lib/data";

/** Get the mtime of a work JSON file */
function getWorkFileDate(workId: string): Date {
  try {
    const filePath = join(process.cwd(), "src/data/works", `${workId}.json`);
    return statSync(filePath).mtime;
  } catch {
    return new Date("2026-04-01");
  }
}

/** Get the most recent mtime across all work JSON files */
function getLatestContentDate(): Date {
  try {
    const dir = join(process.cwd(), "src/data/works");
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    let latest = new Date(0);
    for (const file of files) {
      const mtime = statSync(join(dir, file)).mtime;
      if (mtime > latest) latest = mtime;
    }
    return latest;
  } catch {
    return new Date("2026-04-01");
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://hitofumi.jp";
  const latestDate = getLatestContentDate();

  // 静的ページ
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: latestDate,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/works`,
      lastModified: latestDate,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/authors`,
      lastModified: latestDate,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/search`,
      lastModified: latestDate,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/genre`,
      lastModified: latestDate,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // ジャンルページ
  const genres = getGenreSummary();
  const genrePages: MetadataRoute.Sitemap = genres.map((g) => ({
    url: `${baseUrl}/genre/${encodeURIComponent(g.genre)}`,
    lastModified: latestDate,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  // 作品ページ
  const works = getAllWorks();
  const workPages: MetadataRoute.Sitemap = works.map((w) => ({
    url: `${baseUrl}/work/${w.work_id}`,
    lastModified: getWorkFileDate(w.work_id),
    changeFrequency: "monthly" as const,
    priority: 0.9,
  }));

  // 著者ページ + 名言ページ
  const authors = getAllAuthors();
  const authorPages: MetadataRoute.Sitemap = authors.flatMap((a) => [
    {
      url: `${baseUrl}/author/${encodeURIComponent(a.name)}`,
      lastModified: latestDate,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/author/${encodeURIComponent(a.name)}/meigen`,
      lastModified: latestDate,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    },
  ]);

  // ひとふみページ + 背景解説ページ
  const punchlines = getAllPunchlines();
  const punchlinePages: MetadataRoute.Sitemap = punchlines.flatMap((p) => {
    const workId = p.id.replace(/-\d+$/, "").replace(/-opening$/, "");
    const date = getWorkFileDate(workId);
    return [
      {
        url: `${baseUrl}/punchline/${p.id}`,
        lastModified: date,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      },
      {
        url: `${baseUrl}/punchline/${p.id}/explanation`,
        lastModified: date,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      },
    ];
  });

  return [...staticPages, ...genrePages, ...workPages, ...authorPages, ...punchlinePages];
}
