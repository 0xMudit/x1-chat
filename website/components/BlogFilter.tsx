"use client";

import { useState } from "react";
import PostCard from "./PostCard";
import { categories, type PostSummary } from "@/lib/blog";

export default function BlogFilter({ posts }: { posts: PostSummary[] }) {
  const [active, setActive] = useState("All");
  const available = [
    "All",
    ...categories.filter((category) =>
      posts.some((post) => post.category === category),
    ),
  ];
  const shown =
    active === "All" ? posts : posts.filter((post) => post.category === active);

  return (
    <>
      <div className="blog-toolbar">
        <div className="chips" role="group" aria-label="Filter posts by category">
          {available.map((category) => (
            <button
              key={category}
              type="button"
              className="chip"
              aria-pressed={active === category}
              onClick={() => setActive(category)}
            >
              {category}
            </button>
          ))}
        </div>
        <p className="blog-count" aria-live="polite">
          {shown.length} {shown.length === 1 ? "story" : "stories"}
        </p>
      </div>
      <div className="post-grid">
        {shown.map((post) => (
          <PostCard key={post.slug} post={post} />
        ))}
      </div>
    </>
  );
}
