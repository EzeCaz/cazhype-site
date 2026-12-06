import Link from "next/link";
import { BLOG_THEME_CSS } from "@/lib/blog-theme";
import { getPublishedPosts, seedIfEmpty, type BlogPost } from "@/lib/blog-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

function Cover({ post }: { post: BlogPost }) {
  if (!post.coverImage) {
    return (
      <div className="blog-card-cover" aria-hidden="true">
        <div
          style={{
            width: "100%",
            height: "100%",
            background:
              "linear-gradient(135deg, rgba(54,119,235,.4), rgba(255,1,248,.3))",
          }}
        />
      </div>
    );
  }
  const src = post.coverImage.startsWith("/")
    ? post.coverImage
    : "/" + post.coverImage;
  if (post.hasVideo) {
    return (
      <div className="blog-card-cover">
        <video
          src={src}
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
        />
      </div>
    );
  }
  return (
    <div className="blog-card-cover">
      <img src={src} alt={post.title} loading="lazy" />
    </div>
  );
}

export default async function BlogIndexPage() {
  let posts: BlogPost[] = [];
  let error: string | null = null;
  try {
    await seedIfEmpty();
    posts = await getPublishedPosts();
  } catch (err) {
    console.error("[/blog] failed to load posts:", err);
    error = err instanceof Error ? err.message : "Unknown error";
  }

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
          <a href="/" className="blog-back-link">
            <span aria-hidden="true">&larr;</span> Back to site
          </a>
        </div>
      </header>

      <main>
        <section className="blog-hero">
          <div className="blog-wrap blog-hero-inner">
            <span className="blog-eyebrow">Insights</span>
            <h1 className="blog-display">
              <span className="blog-grad-text">CazHype</span> Blog
            </h1>
            <p>
              AI-driven programmatic advertising for gaming — insights, case
              studies, and the technology shaping the future of casual-games
              media buying.
            </p>
          </div>
        </section>

        <section className="blog-wrap">
          {error ? (
            <div className="blog-empty">
              <p>Could not load blog posts.</p>
              <p style={{ marginTop: 8, fontSize: 13 }}>{error}</p>
            </div>
          ) : posts.length === 0 ? (
            <div className="blog-empty">
              <p>No posts yet. Check back soon.</p>
            </div>
          ) : (
            <div className="blog-grid">
              {posts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="blog-card"
                >
                  <Cover post={post} />
                  <div className="blog-card-body">
                    {post.postType && (
                      <span className="blog-card-type">{post.postType}</span>
                    )}
                    <h3 className="blog-card-title">{post.title}</h3>
                    {post.excerpt && (
                      <p className="blog-card-excerpt">{post.excerpt}</p>
                    )}
                    {post.tags && post.tags.length > 0 && (
                      <div className="blog-card-tags">
                        {post.tags.slice(0, 4).map((t) => (
                          <span key={t} className="blog-card-tag">
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="blog-card-meta">
                      <span className="author">
                        {post.author || "Cazhype"}
                      </span>
                      <span>{formatDate(post.date)}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="blog-footer">
        © 2026 CazHype · Casual Hype S.L. · Barcelona, Spain
      </footer>
    </div>
  );
}
