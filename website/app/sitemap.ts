import type { MetadataRoute } from "next";
import { SITE_URL, allPosts } from "@/lib/blog";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["", "/download", "/pricing", "/changelog", "/blog"];
  const posts = allPosts.map((post) => `/blog/${post.slug}`);
  return [...routes, ...posts].map((route) => ({
    url: SITE_URL + route,
    lastModified: new Date(),
    changeFrequency: route.startsWith("/blog") ? "weekly" : "monthly",
    priority: route === "" ? 1 : route.startsWith("/blog") ? 0.7 : 0.8,
  }));
}
