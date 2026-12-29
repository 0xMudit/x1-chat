import type { Metadata } from "next";
import { ArrowDownToLine, ArrowUpRight, Clock } from "lucide-react";
import BlogFilter from "@/components/BlogFilter";
import Inline from "@/components/Inline";
import {
  AUTHOR,
  allPosts,
  featuredPost,
  formatDate,
  readingTime,
  toSummary,
} from "@/lib/blog";

const title = "Blog";
const description =
  "Notes on local AI, privacy and building software on your own machine from the team behind X1 Chat.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  openGraph: {
    type: "website",
    url: "/blog",
    siteName: "X1 Chat",
    title: "X1 Chat Blog",
    description,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "X1 Chat Blog",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "X1 Chat Blog",
    description,
    images: ["/og-image.png"],
  },
};

export default function BlogPage() {
  return (
    <main id="main-content" tabIndex={-1} className="launch blog">
      <section className="blog-hero">
        <div className="kicker">The X1 Journal</div>
        <div className="blog-hero-row">
          <div className="blog-hero-copy">
            <h1>
              Notes on AI that stays <em>yours.</em>
            </h1>
            <p className="lede">
              How X1 Chat works, why it runs on your PC, and what we learn
              shipping a private assistant for Windows. No growth hacks, no
              uploads — just the engineering and the trade-offs.
            </p>
          </div>
          <div className="blog-stats" aria-label="Blog at a glance">
            <div>
              <strong>{String(allPosts.length).padStart(2, "0")}</strong>
              <span>Stories</span>
            </div>
            <div>
              <strong>0</strong>
              <span>Uploads</span>
            </div>
            <div>
              <strong>Win</strong>
              <span>Local-first</span>
            </div>
          </div>
        </div>
      </section>

      <article className="featured">
        <a
          className="featured-media"
          href={`/blog/${featuredPost.slug}`}
          tabIndex={-1}
          aria-hidden="true"
        >
          <img
            src={featuredPost.cover}
            alt=""
            width={1200}
            height={750}
            loading="eager"
          />
        </a>
        <div className="featured-copy">
          <div className="post-meta">
            <span className="post-tag">Featured</span>
            <span>{featuredPost.category}</span>
            <span>·</span>
            <span>{formatDate(featuredPost.date)}</span>
          </div>
          <h2>
            <a href={`/blog/${featuredPost.slug}`}>{featuredPost.title}</a>
          </h2>
          <p>
            <Inline text={featuredPost.dek} />
          </p>
          <div className="byline">
            <img src="/logo.svg" width={30} height={30} alt="" />
            <span>
              <strong>{AUTHOR.name}</strong> <span className="dot">·</span>{" "}
              <Clock size={13} aria-hidden="true" style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
              {readingTime(featuredPost)} min read
            </span>
          </div>
          <a
            className="quiet-link"
            href={`/blog/${featuredPost.slug}`}
            style={{ color: "var(--ember)" }}
          >
            Read the story <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </article>

      <BlogFilter posts={allPosts.map(toSummary)} />

      <section className="launch-final blog-cta">
        <h2>Chat without the upload.</h2>
        <p>
          One installer for Windows 10 and 11. The starter model downloads once,
          then X1 works offline.
        </p>
        <a className="pill" href="/download">
          <ArrowDownToLine size={19} aria-hidden="true" />
          Download for Windows
        </a>
        <a
          className="quiet-link"
          href={AUTHOR.repo}
          target="_blank"
          rel="noreferrer"
          style={{ marginTop: 18 }}
        >
          Read the source on GitHub <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </section>
    </main>
  );
}
