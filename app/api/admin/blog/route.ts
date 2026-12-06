import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  createPost,
  deletePost,
  ensureSchema,
  getAllPosts,
  getPostBySlug,
  seedIfEmpty,
  updatePost,
  type NewBlogPost,
  type UpdateBlogPost,
} from "@/lib/blog-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
}

function badRequest(message: string) {
  return NextResponse.json({ ok: false, error: message }, { status: 400 });
}

// GET /api/admin/blog        → all posts (including unpublished)
// GET /api/admin/blog?slug=x → single post by slug (admin: includes unpublished)
export async function GET(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug");
  try {
    await ensureSchema();
    await seedIfEmpty();
    if (slug) {
      const post = await getPostBySlug(slug.trim());
      if (!post) {
        return NextResponse.json(
          { ok: false, error: "Post not found" },
          { status: 404 },
        );
      }
      return NextResponse.json({ ok: true, post });
    }
    const posts = await getAllPosts();
    return NextResponse.json({ ok: true, posts });
  } catch (err) {
    console.error("[api/admin/blog] GET error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load posts" },
      { status: 500 },
    );
  }
}

interface PostPayload {
  id?: unknown;
  slug?: unknown;
  title?: unknown;
  excerpt?: unknown;
  body?: unknown;
  tags?: unknown;
  cta?: unknown;
  author?: unknown;
  date?: unknown;
  dayNumber?: unknown;
  postType?: unknown;
  coverImage?: unknown;
  hasVideo?: unknown;
  published?: unknown;
}

function toString(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

function toTags(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.map((t) => toString(t).trim()).filter(Boolean);
  }
  if (typeof v === "string") {
    return v
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toBool(v: unknown, fallback: boolean): boolean {
  if (v === null || v === undefined) return fallback;
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    if (v === "true" || v === "1") return true;
    if (v === "false" || v === "0") return false;
  }
  return fallback;
}

// POST /api/admin/blog  { ...postData }  → create new post
export async function POST(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  let body: PostPayload;
  try {
    body = (await req.json()) as PostPayload;
  } catch {
    return badRequest("Invalid JSON body");
  }

  const slug = toString(body.slug).trim();
  const title = toString(body.title).trim();
  if (!slug) return badRequest("Slug is required");
  if (!title) return badRequest("Title is required");

  // Validate slug uniqueness (across all posts)
  try {
    const existing = await getPostBySlug(slug);
    if (existing) {
      return NextResponse.json(
        { ok: false, error: `Slug "${slug}" is already in use` },
        { status: 409 },
      );
    }
  } catch (err) {
    console.error("[api/admin/blog] POST slug check failed:", err);
  }

  const newPost: NewBlogPost = {
    id: toString(body.id).trim() || undefined,
    slug,
    title,
    excerpt: toString(body.excerpt),
    body: toString(body.body),
    tags: toTags(body.tags),
    cta: toString(body.cta),
    author: toString(body.author),
    date: toString(body.date),
    dayNumber: toNumber(body.dayNumber),
    postType: toString(body.postType) || "IMAGE",
    coverImage: toString(body.coverImage),
    hasVideo: toBool(body.hasVideo, false),
    published: toBool(body.published, true),
  };

  try {
    const post = await createPost(newPost);
    return NextResponse.json({ ok: true, post }, { status: 201 });
  } catch (err) {
    console.error("[api/admin/blog] POST create failed:", err);
    const msg = err instanceof Error ? err.message : "Failed to create post";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

interface PutPayload extends PostPayload {}

// PUT /api/admin/blog  { id, ...postData }  → update existing post
export async function PUT(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  let body: PutPayload;
  try {
    body = (await req.json()) as PutPayload;
  } catch {
    return badRequest("Invalid JSON body");
  }
  const id = toString(body.id).trim();
  if (!id) return badRequest("Missing id");

  // If slug is being changed, validate uniqueness
  if (body.slug !== undefined) {
    const newSlug = toString(body.slug).trim();
    if (!newSlug) return badRequest("Slug cannot be empty");
    try {
      const existing = await getPostBySlug(newSlug);
      if (existing && existing.id !== id) {
        return NextResponse.json(
          { ok: false, error: `Slug "${newSlug}" is already in use` },
          { status: 409 },
        );
      }
    } catch (err) {
      console.error("[api/admin/blog] PUT slug check failed:", err);
    }
  }

  const update: UpdateBlogPost = {};
  if (body.slug !== undefined) update.slug = toString(body.slug).trim();
  if (body.title !== undefined) update.title = toString(body.title).trim();
  if (body.excerpt !== undefined) update.excerpt = toString(body.excerpt);
  if (body.body !== undefined) update.body = toString(body.body);
  if (body.tags !== undefined) update.tags = toTags(body.tags);
  if (body.cta !== undefined) update.cta = toString(body.cta);
  if (body.author !== undefined) update.author = toString(body.author);
  if (body.date !== undefined) update.date = toString(body.date);
  if (body.dayNumber !== undefined)
    update.dayNumber = toNumber(body.dayNumber);
  if (body.postType !== undefined)
    update.postType = toString(body.postType) || "IMAGE";
  if (body.coverImage !== undefined)
    update.coverImage = toString(body.coverImage);
  if (body.hasVideo !== undefined)
    update.hasVideo = toBool(body.hasVideo, false);
  if (body.published !== undefined)
    update.published = toBool(body.published, true);

  try {
    const post = await updatePost(id, update);
    if (!post) {
      return NextResponse.json(
        { ok: false, error: "Post not found" },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true, post });
  } catch (err) {
    console.error("[api/admin/blog] PUT update failed:", err);
    const msg = err instanceof Error ? err.message : "Failed to update post";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}

// DELETE /api/admin/blog?id=xxx  → delete post
export async function DELETE(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  const url = new URL(req.url);
  const id = url.searchParams.get("id") ?? "";
  if (!id) return badRequest("Missing id");
  try {
    const deleted = await deletePost(id);
    if (!deleted) {
      return NextResponse.json(
        { ok: false, error: "Post not found" },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/admin/blog] DELETE failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to delete post" },
      { status: 500 },
    );
  }
}
