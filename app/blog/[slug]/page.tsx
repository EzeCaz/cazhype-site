import Link from "next/link";
import { notFound } from "next/navigation";
import { BLOG_THEME_CSS } from "@/lib/blog-theme";
import {
  getPostBySlug,
  getPublishedPosts,
  seedIfEmpty,
  type BlogPost,
} from "@/lib/blog-db";

export const runtime = "nodejs";
// Use ISR: pages are statically generated at build time and revalidated periodically
export const revalidate = 300; // Revalidate every 5 minutes

// Pre-generate all blog post pages at build time from seed data
import seedData from "@/lib/blog-seed.json";
export function generateStaticParams() {
  return (seedData as Array<{ slug: string }>).map((post) => ({
    slug: post.slug,
  }));
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function renderBody(body: string): { type: "text" | "html"; content: string }[] {
  if (!body) return [];
  // Split on double newlines (any combination of \n and \r).
  const blocks = body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  // Detect HTML blocks (tables, etc.) vs plain text
  return blocks.map((block) => {
    if (block.startsWith("<table") || block.startsWith("<div") || block.startsWith("<ul") || block.startsWith("<ol")) {
      return { type: "html" as const, content: block };
    }
    return { type: "text" as const, content: block };
  });
}

function coverSrc(post: BlogPost): string {
  if (!post.coverImage) return "";
  return post.coverImage.startsWith("/")
    ? post.coverImage
    : "/" + post.coverImage;
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  let title = "CazHype Blog";
  let description = "Insights from CazHype";
  try {
    await seedIfEmpty();
    const post = await getPostBySlug(slug);
    if (post && post.published) {
      title = `${post.title} · CazHype Blog`;
      description = post.excerpt || title;
    }
  } catch {
    // ignore — fall back to defaults
  }
  return {
    title,
    description,
    robots: { index: true, follow: true },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  // Try seed data FIRST (always available, no DB dependency)
  const seedPosts = (await import("@/lib/blog-seed.json")).default as BlogPost[];
  let post = seedPosts.find((p) => p.slug === slug) || null;

  // Then try to get the DB version (might have admin edits)
  try {
    await seedIfEmpty();
    const dbPost = await getPostBySlug(slug);
    if (dbPost) post = dbPost; // DB version takes priority (has admin edits)
  } catch (e) {
    console.error("[blog/slug] DB error, using seed data:", e);
  }

  let allPosts: BlogPost[] = seedPosts;
  try {
    const dbPosts = await getPublishedPosts();
    if (dbPosts.length > 0) allPosts = dbPosts;
  } catch (err) {
    console.error("[/blog/[slug]] failed to load all posts, using seed:", err);
  }

  if (!post || !post.published) {
    notFound();
  }

  // Build prev/next navigation. We sort published posts by date desc, so
  // "previous" is the older post and "next" is the newer one.
  const sorted = allPosts.slice().sort((a, b) => {
    const ta = new Date(a.date || a.createdAt).getTime();
    const tb = new Date(b.date || b.createdAt).getTime();
    return tb - ta;
  });
  const idx = sorted.findIndex((p) => p.id === post!.id);
  const prev = idx > 0 ? sorted[idx - 1] : null; // newer post
  const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null; // older post

  const src = coverSrc(post);
  const paragraphs = renderBody(post.body);

  return (
    <div className="blog-root">
      <style dangerouslySetInnerHTML={{ __html: BLOG_THEME_CSS }} />
      <header className="blog-header">
        <div className="blog-wrap blog-header-inner">
          <a
            href="/"
            aria-label="CazHype — back to site"
            className="blog-logo-mask"
          >
            <span className="sr-only">CazHype</span>
          </a>
          <Link href="/blog" className="blog-back-link">
            <span aria-hidden="true">&larr;</span> Back to blog
          </Link>
        </div>
      </header>

      <main>
        <section className="post-hero">
          <div className="blog-wrap post-hero-inner">
            <span className="blog-post-logo" role="img" aria-label="Cazhype"></span>
            <h1 className="post-title">
              <span className="blog-grad-text">{post.title}</span>
            </h1>
            <div className="post-meta">
              {post.author && (
                <span className="author">{post.author}</span>
              )}
              {post.author && post.date && <span className="sep">·</span>}
              {post.date && <time dateTime={post.date}>{formatDate(post.date)}</time>}
              {post.dayNumber != null && (
                <>
                  <span className="sep">·</span>
                  <span>Day {post.dayNumber}</span>
                </>
              )}
            </div>
            {post.tags && post.tags.length > 0 && (
              <div className="post-tags-row">
                {post.tags.map((t) => (
                  <span key={t} className="blog-card-tag">
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {src && (
          <div className="post-cover">
            {post.hasVideo ? (
              <video
                src={src}
                controls
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
              />
            ) : (
              <img src={src} alt={post.title} />
            )}
          </div>
        )}

        <article className="post-body">
          {paragraphs.length > 0 ? (
            paragraphs.map((block, i) =>
              block.type === "html" ? (
                <div key={i} dangerouslySetInnerHTML={{ __html: block.content }} />
              ) : (
                <p key={i} style={{ whiteSpace: "pre-wrap" }}>{block.content}</p>
              )
            )
          ) : (
            <p style={{ color: "rgba(255,255,255,.5)" }}>
              This post has no content yet.
            </p>
          )}
        </article>

        {post.cta && (
          <div className="post-cta">
            <p>{post.cta}</p>
            <a href="/#contact" rel="noopener">
              Talk to our team <span aria-hidden="true">&rarr;</span>
            </a>
          </div>
        )}

        <nav className="post-nav" aria-label="Post navigation">
          <Link
            href={prev ? `/blog/${prev.slug}` : "#"}
            className={prev ? "" : "empty"}
            aria-disabled={!prev}
          >
            <span className="nav-label">&larr; Newer post</span>
            <span className="nav-title">
              {prev ? prev.title : "No newer post"}
            </span>
          </Link>
          <Link
            href={next ? `/blog/${next.slug}` : "#"}
            className={next ? "next" : "next empty"}
            aria-disabled={!next}
          >
            <span className="nav-label">Older post &rarr;</span>
            <span className="nav-title">
              {next ? next.title : "No older post"}
            </span>
          </Link>
        </nav>
      </main>

      <footer className="blog-footer">
        © 2026 CazHype · Casual Hype S.L. · Barcelona, Spain
      </footer>
    </div>
  );
}
