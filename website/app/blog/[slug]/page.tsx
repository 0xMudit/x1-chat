import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { ArrowDownToLine, ArrowLeft, ArrowUpRight, Clock } from "lucide-react";
import Inline from "@/components/Inline";
import PostCard from "@/components/PostCard";
import {
  AUTHOR,
  SITE_URL,
  allPosts,
  formatDate,
  getPost,
  readingTime,
  relatedPosts,
  toSummary,
  type Block,
} from "@/lib/blog";

export function generateStaticParams() {
  return allPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return { title: "Story not found" };
  const url = `/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.dek,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      siteName: "X1 Chat",
      title: post.title,
      description: post.dek,
      publishedTime: post.date,
      authors: [AUTHOR.url],
      tags: post.tags,
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.dek,
      images: ["/og-image.png"],
    },
  };
}

function renderBlocks(blocks: Block[]) {
  const out: ReactNode[] = [];
  let ctas: { label: string; href: string }[] = [];

  const flushCtas = () => {
    if (ctas.length === 0) return;
    out.push(
      <div className="cta-row" key={`cta-${out.length}`}>
        {ctas.map((cta) => {
          const external = /^https?:\/\//.test(cta.href);
          return (
            <a
              key={cta.href}
              href={cta.href}
              {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
            >
              {cta.label}
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          );
        })}
      </div>,
    );
    ctas = [];
  };

  blocks.forEach((block, index) => {
    if (block.type === "cta") {
      ctas.push(block);
      return;
    }
    flushCtas();
    switch (block.type) {
      case "p":
        out.push(
          <p key={index}>
            <Inline text={block.text} />
          </p>,
        );
        break;
      case "h2":
        out.push(<h2 key={index}>{block.text}</h2>);
        break;
      case "h3":
        out.push(<h3 key={index}>{block.text}</h3>);
        break;
      case "ul":
        out.push(
          <ul key={index}>
            {block.items.map((item, i) => (
              <li key={i}>
                <Inline text={item} />
              </li>
            ))}
          </ul>,
        );
        break;
      case "ol":
        out.push(
          <ol key={index}>
            {block.items.map((item, i) => (
              <li key={i}>
                <Inline text={item} />
              </li>
            ))}
          </ol>,
        );
        break;
      case "quote":
        out.push(
          <blockquote key={index}>
            <p>
              <Inline text={block.text} />
            </p>
            {block.cite && <cite>{block.cite}</cite>}
          </blockquote>,
        );
        break;
      case "callout":
        out.push(
          <aside className="callout" key={index}>
            <strong>{block.title}</strong>
            <p>
              <Inline text={block.text} />
            </p>
          </aside>,
        );
        break;
      case "code":
        out.push(
          <div className="code-card" key={index}>
            {block.label && <header>{block.label}</header>}
            <pre>
              <code>{block.code}</code>
            </pre>
          </div>,
        );
        break;
    }
  });
  flushCtas();
  return out;
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const post = getPost((await params).slug);
  if (!post) notFound();

  const related = relatedPosts(post, 2);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.dek,
    datePublished: post.date,
    dateModified: post.date,
    author: {
      "@type": "Person",
      name: AUTHOR.name,
      url: AUTHOR.url,
    },
    publisher: {
      "@type": "Organization",
      name: "X1 Chat",
      url: SITE_URL,
    },
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    image: `${SITE_URL}${post.cover}`,
  };

  return (
    <main id="main-content" tabIndex={-1} className="launch blog">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <article className="article">
        <a className="back-link" href="/blog">
          <ArrowLeft size={15} aria-hidden="true" /> All stories
        </a>
        <header className="article-head">
          <div className="post-meta">
            <a className="post-tag" href="/blog">
              {post.category}
            </a>
            <span>{formatDate(post.date)}</span>
            <span>·</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Clock size={12} aria-hidden="true" />
              {readingTime(post)} min read
            </span>
          </div>
          <h1>{post.title}</h1>
          <p className="article-dek">{post.dek}</p>
          <div className="byline">
            <img src="/logo.svg" width={36} height={36} alt="" />
            <span>
              <strong>{AUTHOR.name}</strong> <span className="dot">·</span>{" "}
              <a href={AUTHOR.url} target="_blank" rel="noreferrer">
                {AUTHOR.handle}
              </a>
            </span>
          </div>
        </header>

        <figure className="article-cover">
          <img
            src={post.cover}
            alt={post.coverAlt}
            width={1200}
            height={750}
            loading="eager"
          />
        </figure>

        <div className="prose">{renderBlocks(post.body)}</div>

        <footer className="article-foot">
          <div className="tag-row" aria-label="Tags">
            {post.tags.map((tag) => (
              <span className="tag-link" key={tag}>
                {tag}
              </span>
            ))}
          </div>
          <div className="author-card">
            <img src="/logo.svg" width={38} height={38} alt="" />
            <div>
              <strong>{AUTHOR.name}</strong>
              <a href={AUTHOR.url} target="_blank" rel="noreferrer">
                github.com/0xMudit <ArrowUpRight size={11} aria-hidden="true" />
              </a>
            </div>
          </div>
        </footer>
      </article>

      {related.length > 0 && (
        <section className="related" aria-label="Related stories">
          <div className="related-head">
            <h2>Keep reading</h2>
            <a href="/blog">All stories</a>
          </div>
          <div className="post-grid">
            {related.map((item) => (
              <PostCard key={item.slug} post={toSummary(item)} />
            ))}
          </div>
        </section>
      )}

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
      </section>
    </main>
  );
}
