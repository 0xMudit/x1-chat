import Inline from "./Inline";
import { ArrowUpRight, Clock } from "lucide-react";
import { formatDate, type PostSummary } from "@/lib/blog";

export default function PostCard({
  post,
  eager = false,
}: {
  post: PostSummary;
  eager?: boolean;
}) {
  return (
    <article className="post-card">
      <a
        href={`/blog/${post.slug}`}
        className="post-card-media"
        tabIndex={-1}
        aria-hidden="true"
      >
        <img
          src={post.cover}
          alt=""
          width={1200}
          height={750}
          loading={eager ? "eager" : "lazy"}
        />
      </a>
      <div className="post-card-body">
        <div className="post-meta">
          <span className="post-tag">{post.category}</span>
          <span>{formatDate(post.date)}</span>
        </div>
        <h3>
          <a href={`/blog/${post.slug}`}>{post.title}</a>
        </h3>
        <p>
          <Inline text={post.dek} />
        </p>
        <div className="post-card-foot">
          <span className="post-read">
            <Clock size={13} aria-hidden="true" />
            {post.readMinutes} min read
          </span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </div>
      </div>
    </article>
  );
}
