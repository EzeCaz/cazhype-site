import { NextResponse } from "next/server";
import {
  getPostBySlug,
  getPublishedPosts,
  seedIfEmpty,
} from "@/lib/blog-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/blog           → { posts: [...] }   (published only)
// GET /api/blog?slug=xxx  → { post: {...} }    (single, by slug)
export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug");

  try {
    // Ensure the table is seeded on first access (no auth required).
    await seedIfEmpty();

    if (slug) {
      const post = await getPostBySlug(slug.trim());
      if (!post) {
        return NextResponse.json(
          { ok: false, error: "Post not found" },
          { status: 404 },
        );
      }
      // Don't expose unpublished posts via the public API
      if (!post.published) {
        return NextResponse.json(
          { ok: false, error: "Post not found" },
          { status: 404 },
        );
      }
      return NextResponse.json({ ok: true, post });
    }

    const posts = await getPublishedPosts();
    return NextResponse.json({ ok: true, posts });
  } catch (err) {
    console.error("[api/blog] GET error:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { ok: false, error: "Failed to load blog", detail: msg },
      { status: 500 },
    );
  }
}
