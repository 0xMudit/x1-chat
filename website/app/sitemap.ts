import type { MetadataRoute } from "next";
import { SITE_URL, allPosts } from "@/lib/blog";

export default function sitemap(): MetadataRoute.Sitemap {
  const latestPostDate = allPosts.reduce<string | undefined>(
    (latest, post) => (!latest || post.date > latest ? post.date : latest),
    undefined,
  );
  const routes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/contributors`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/roadmap`, changeFrequency: "weekly", priority: 0.8 },
    { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/download`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/pricing`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/changelog`, changeFrequency: "monthly", priority: 0.8 },
    {
      url: `${SITE_URL}/blog`,
      ...(latestPostDate ? { lastModified: latestPostDate } : {}),
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];
  const posts: MetadataRoute.Sitemap = allPosts.map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: post.date,
    changeFrequency: "weekly",
    priority: 0.7,
  }));
  return [...routes, ...posts];
}
