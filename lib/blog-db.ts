// Blog storage layer.
//
// Mirrors the pattern used in lib/db.ts:
//   - PostgreSQL via the `pg` driver when POSTGRES_URL points to a real DB
//   - Local JSON-file fallback so the app keeps working in dev/sandbox
//
// Table `blog_posts` stores all blog content used by the public /blog pages
// and the admin blog manager.

import { promises as fs } from "fs";
import path from "path";
import { Pool } from "pg";

// ---------- types ----------

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  tags: string[];
  cta: string;
  author: string;
  date: string; // ISO date (YYYY-MM-DD)
  dayNumber: number | null;
  postType: string;
  coverImage: string;
  hasVideo: boolean;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NewBlogPost {
  id?: string;
  slug: string;
  title: string;
  excerpt?: string;
  body?: string;
  tags?: string[];
  cta?: string;
  author?: string;
  date?: string;
  dayNumber?: number | null;
  postType?: string;
  coverImage?: string;
  hasVideo?: boolean;
  published?: boolean;
}

export interface UpdateBlogPost {
  slug?: string;
  title?: string;
  excerpt?: string;
  body?: string;
  tags?: string[];
  cta?: string;
  author?: string;
  date?: string;
  dayNumber?: number | null;
  postType?: string;
  coverImage?: string;
  hasVideo?: boolean;
  published?: boolean;
}

// ---------- storage mode detection (mirrors lib/db.ts) ----------

function postgresUrl(): string {
  return (
    process.env.POSTGRES_URL ??
    process.env.POSTGRES_PRISMA_URL ??
    process.env.DATABASE_URL ??
    ""
  );
}

function hasRealPostgres(): boolean {
  const url = postgresUrl();
  if (!url) return false;
  if (url === "postgresql://placeholder") return false;
  if (!/^postgres(ql)?:\/\//.test(url)) return false;
  try {
    const u = new URL(url);
    return Boolean(u.hostname && u.hostname !== "placeholder");
  } catch {
    return false;
  }
}

let pool: Pool | null = null;
let cachedMode: "postgres" | "local" | null = null;

async function getPool(): Promise<Pool> {
  if (pool) return pool;
  const url = postgresUrl();
  pool = new Pool({
    connectionString: url,
    ssl: false,
    max: 3,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  });
  return pool;
}

async function detectMode(): Promise<"postgres" | "local"> {
  if (cachedMode) return cachedMode;
  if (!hasRealPostgres()) {
    cachedMode = "local";
    return cachedMode;
  }
  try {
    const p = await getPool();
    const client = await p.connect();
    try {
      await client.query("SELECT 1");
      cachedMode = "postgres";
    } finally {
      client.release();
    }
  } catch (err) {
    console.warn("[blog-db] Postgres unavailable, falling back to local store:", err);
    cachedMode = "local";
  }
  return cachedMode;
}

// ---------- seed data fallback ----------
// When Postgres is unavailable and no local file exists, use the seed data
// Read from filesystem at runtime (works in serverless functions)
import seedData from "./blog-seed.json";

function getSeedPostBySlug(slug: string): BlogPost | null {
  const posts = seedData as BlogPost[];
  const post = posts.find((p) => p.slug === slug);
  if (!post) return null;
  // Ensure all required fields have defaults
  return {
    ...post,
    published: post.published !== false,
    createdAt: post.createdAt || new Date().toISOString(),
    updatedAt: post.updatedAt || new Date().toISOString(),
  };
}

function getSeedPublishedPosts(): BlogPost[] {
  const posts = seedData as BlogPost[];
  return posts.map((p) => ({
    ...p,
    published: p.published !== false,
    createdAt: p.createdAt || new Date().toISOString(),
    updatedAt: p.updatedAt || new Date().toISOString(),
  }));
}

// ---------- local JSON-file store ----------

const LOCAL_DIR = path.join(process.cwd(), "data");
const LOCAL_FILE = path.join(LOCAL_DIR, "blog-posts.json");

interface LocalStore {
  posts: BlogPost[];
}

async function readLocal(): Promise<LocalStore> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf-8");
    const parsed = JSON.parse(raw) as LocalStore;
    if (!parsed.posts) parsed.posts = [];
    return parsed;
  } catch {
    return { posts: [] };
  }
}

async function writeLocal(store: LocalStore): Promise<void> {
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(store, null, 2), "utf-8");
}

// ---------- helpers ----------

function genId(): string {
  return (
    "post_" +
    Date.now().toString(36) +
    "_" +
    Math.random().toString(36).slice(2, 10)
  );
}

function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .filter((t) => typeof t === "string")
    .map((t) => (t as string).trim())
    .filter(Boolean);
}

interface DbRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  tags: string[] | null;
  cta: string | null;
  author: string | null;
  date: string | null;
  day_number: number | null;
  post_type: string | null;
  cover_image: string | null;
  has_video: boolean | null;
  published: boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

function rowToPost(r: DbRow): BlogPost {
  const toDateStr = (v: string | Date | null): string => {
    if (!v) return "";
    if (v instanceof Date) return v.toISOString();
    return v;
  };
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt ?? "",
    body: r.body ?? "",
    tags: normalizeTags(r.tags),
    cta: r.cta ?? "",
    author: r.author ?? "",
    date: r.date ?? "",
    dayNumber: r.day_number,
    postType: r.post_type ?? "",
    coverImage: r.cover_image ?? "",
    hasVideo: Boolean(r.has_video),
    published: Boolean(r.published),
    createdAt: toDateStr(r.created_at),
    updatedAt: toDateStr(r.updated_at),
  };
}

// ---------- schema ----------

export async function ensureSchema(): Promise<void> {
  const mode = await detectMode();
  if (mode !== "postgres") return;
  const p = await getPool();
  const client = await p.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS blog_posts (
        id VARCHAR(100) PRIMARY KEY,
        slug VARCHAR(255) UNIQUE NOT NULL,
        title VARCHAR(500) NOT NULL,
        excerpt TEXT,
        body TEXT,
        tags TEXT[],
        cta TEXT,
        author VARCHAR(255),
        date DATE,
        day_number INTEGER,
        post_type VARCHAR(50),
        cover_image VARCHAR(500),
        has_video BOOLEAN DEFAULT FALSE,
        published BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    // Updated-at trigger (idempotent)
    await client.query(`
      CREATE OR REPLACE FUNCTION blog_posts_set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_trigger WHERE tgname = 'blog_posts_updated_at'
        ) THEN
          CREATE TRIGGER blog_posts_updated_at
          BEFORE UPDATE ON blog_posts
          FOR EACH ROW EXECUTE FUNCTION blog_posts_set_updated_at();
        END IF;
      END$$;
    `);
  } finally {
    client.release();
  }
}

// ---------- seed ----------

async function loadSeedData(): Promise<BlogPost[]> {
  const seedPath = path.join(process.cwd(), "lib", "blog-seed.json");
  const raw = await fs.readFile(seedPath, "utf-8");
  const arr = JSON.parse(raw) as Array<Record<string, unknown>>;
  const now = new Date().toISOString();
  return arr.map((p) => ({
    id: String(p.id ?? genId()),
    slug: String(p.slug ?? ""),
    title: String(p.title ?? ""),
    excerpt: String(p.excerpt ?? ""),
    body: String(p.body ?? ""),
    tags: normalizeTags(p.tags),
    cta: String(p.cta ?? ""),
    author: String(p.author ?? ""),
    date: String(p.date ?? ""),
    dayNumber: typeof p.dayNumber === "number" ? p.dayNumber : null,
    postType: String(p.postType ?? "IMAGE"),
    coverImage: String(p.coverImage ?? ""),
    hasVideo: Boolean(p.hasVideo),
    published: true,
    createdAt: now,
    updatedAt: now,
  }));
}

export async function seedIfEmpty(): Promise<void> {
  await ensureSchema();
  const existing = await getAllPosts();
  const seeds = await loadSeedData();
  
  // If no posts exist, seed all
  if (existing.length === 0) {
    for (const post of seeds) {
      await createPost(post);
    }
    console.log(`[blog-db] Seeded ${seeds.length} blog posts`);
    return;
  }
  
  // Check if any seed post is missing or has different body (needs update)
  for (const seed of seeds) {
    const existingPost = existing.find((p) => p.slug === seed.slug);
    if (!existingPost) {
      await createPost(seed);
      console.log(`[blog-db] Added missing post: ${seed.slug}`);
    } else if (existingPost.body !== seed.body) {
      await updatePost(existingPost.id, seed);
      console.log(`[blog-db] Updated post content: ${seed.slug}`);
    }
  }
}

// ---------- public API ----------

export async function getAllPosts(): Promise<BlogPost[]> {
  const mode = await detectMode();
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        const result = await client.query(
          `SELECT id, slug, title, excerpt, body, tags, cta, author,
                  date, day_number, post_type, cover_image, has_video, published,
                  to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at,
                  to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as updated_at
           FROM blog_posts
           ORDER BY date DESC NULLS LAST, created_at DESC`,
        );
        return result.rows.map((r) => rowToPost(r as DbRow));
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[blog-db] Postgres list failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  const store = await readLocal();
  const localPosts = store.posts.slice().sort((a, b) => {
    const ta = new Date(a.date || a.createdAt).getTime();
    const tb = new Date(b.date || b.createdAt).getTime();
    return tb - ta;
  });
  if (localPosts.length > 0) return localPosts;
  // Final fallback: seed data
  return getSeedPublishedPosts();
}

export async function getPublishedPosts(): Promise<BlogPost[]> {
  const all = await getAllPosts();
  if (all.length > 0) return all.filter((p) => p.published);
  // Fallback to seed data if DB is empty/unavailable
  return getSeedPublishedPosts();
}

export async function getPostBySlug(slug: string): Promise<BlogPost | null> {
  if (!slug) return null;
  const mode = await detectMode();
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        const result = await client.query(
          `SELECT id, slug, title, excerpt, body, tags, cta, author,
                  date, day_number, post_type, cover_image, has_video, published,
                  to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at,
                  to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as updated_at
           FROM blog_posts
           WHERE slug = $1
           LIMIT 1`,
          [slug],
        );
        if (result.rows.length === 0) {
          // Not in DB — try seed data as fallback
          return getSeedPostBySlug(slug);
        }
        return rowToPost(result.rows[0] as DbRow);
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[blog-db] Postgres getBySlug failed, using seed data:", err);
      cachedMode = "local";
      // Fall through to seed data fallback
    }
  }
  // Try local file first, then seed data
  const store = await readLocal();
  const local = store.posts.find((p) => p.slug === slug);
  if (local) return local;
  // Final fallback: seed data (always available)
  return getSeedPostBySlug(slug);
}

export async function createPost(data: NewBlogPost): Promise<BlogPost> {
  await ensureSchema();
  const id = (data.id && String(data.id).trim()) || genId();
  const slug = (data.slug || "").trim();
  const title = (data.title || "").trim();
  if (!slug) throw new Error("Slug is required");
  if (!title) throw new Error("Title is required");

  const post: BlogPost = {
    id,
    slug,
    title,
    excerpt: data.excerpt ?? "",
    body: data.body ?? "",
    tags: normalizeTags(data.tags),
    cta: data.cta ?? "",
    author: data.author ?? "",
    date: data.date ?? "",
    dayNumber: typeof data.dayNumber === "number" ? data.dayNumber : null,
    postType: data.postType ?? "IMAGE",
    coverImage: data.coverImage ?? "",
    hasVideo: Boolean(data.hasVideo),
    published: data.published !== false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const mode = await detectMode();
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        const result = await client.query(
          `INSERT INTO blog_posts
             (id, slug, title, excerpt, body, tags, cta, author, date,
              day_number, post_type, cover_image, has_video, published)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
           RETURNING id, slug, title, excerpt, body, tags, cta, author,
                     date, day_number, post_type, cover_image, has_video, published,
                     to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at,
                     to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as updated_at`,
          [
            post.id,
            post.slug,
            post.title,
            post.excerpt,
            post.body,
            post.tags,
            post.cta,
            post.author,
            post.date || null,
            post.dayNumber,
            post.postType,
            post.coverImage,
            post.hasVideo,
            post.published,
          ],
        );
        cachedMode = "postgres";
        return rowToPost(result.rows[0] as DbRow);
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[blog-db] Postgres create failed, falling back to local:", err);
      cachedMode = "local";
      // Fall through to local store
    }
  }
  // local store
  const store = await readLocal();
  if (store.posts.some((p) => p.slug === post.slug)) {
    throw new Error(`A post with slug "${post.slug}" already exists`);
  }
  store.posts.push(post);
  await writeLocal(store);
  return post;
}

export async function updatePost(
  id: string,
  data: UpdateBlogPost,
): Promise<BlogPost | null> {
  if (!id) return null;
  const mode = await detectMode();
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        const sets: string[] = [];
        const vals: unknown[] = [];
        let i = 1;
        const push = (col: string, val: unknown) => {
          sets.push(`${col} = $${i++}`);
          vals.push(val);
        };
        if (data.slug !== undefined) push("slug", data.slug.trim());
        if (data.title !== undefined) push("title", data.title.trim());
        if (data.excerpt !== undefined) push("excerpt", data.excerpt);
        if (data.body !== undefined) push("body", data.body);
        if (data.tags !== undefined) push("tags", normalizeTags(data.tags));
        if (data.cta !== undefined) push("cta", data.cta);
        if (data.author !== undefined) push("author", data.author);
        if (data.date !== undefined) push("date", data.date || null);
        if (data.dayNumber !== undefined)
          push("day_number", typeof data.dayNumber === "number" ? data.dayNumber : null);
        if (data.postType !== undefined) push("post_type", data.postType);
        if (data.coverImage !== undefined) push("cover_image", data.coverImage);
        if (data.hasVideo !== undefined) push("has_video", Boolean(data.hasVideo));
        if (data.published !== undefined) push("published", data.published !== false);

        if (sets.length === 0) {
          const result = await client.query(
            `SELECT id, slug, title, excerpt, body, tags, cta, author,
                    date, day_number, post_type, cover_image, has_video, published,
                    to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at,
                    to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as updated_at
             FROM blog_posts WHERE id = $1`,
            [id],
          );
          if (result.rows.length === 0) return null;
          return rowToPost(result.rows[0] as DbRow);
        }
        sets.push(`updated_at = CURRENT_TIMESTAMP`);
        vals.push(id);
        const result = await client.query(
          `UPDATE blog_posts SET ${sets.join(", ")}
           WHERE id = $${i}
           RETURNING id, slug, title, excerpt, body, tags, cta, author,
                     date, day_number, post_type, cover_image, has_video, published,
                     to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at,
                     to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as updated_at`,
          vals,
        );
        if (result.rows.length === 0) return null;
        return rowToPost(result.rows[0] as DbRow);
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[blog-db] Postgres update failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  // local store
  const store = await readLocal();
  const idx = store.posts.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const existing = store.posts[idx];
  const updated: BlogPost = {
    ...existing,
    ...(data.slug !== undefined ? { slug: data.slug.trim() } : {}),
    ...(data.title !== undefined ? { title: data.title.trim() } : {}),
    ...(data.excerpt !== undefined ? { excerpt: data.excerpt } : {}),
    ...(data.body !== undefined ? { body: data.body } : {}),
    ...(data.tags !== undefined ? { tags: normalizeTags(data.tags) } : {}),
    ...(data.cta !== undefined ? { cta: data.cta } : {}),
    ...(data.author !== undefined ? { author: data.author } : {}),
    ...(data.date !== undefined ? { date: data.date } : {}),
    ...(data.dayNumber !== undefined
      ? {
          dayNumber:
            typeof data.dayNumber === "number" ? data.dayNumber : null,
        }
      : {}),
    ...(data.postType !== undefined ? { postType: data.postType } : {}),
    ...(data.coverImage !== undefined ? { coverImage: data.coverImage } : {}),
    ...(data.hasVideo !== undefined ? { hasVideo: Boolean(data.hasVideo) } : {}),
    ...(data.published !== undefined
      ? { published: data.published !== false }
      : {}),
    updatedAt: new Date().toISOString(),
  };
  store.posts[idx] = updated;
  await writeLocal(store);
  return updated;
}

export async function deletePost(id: string): Promise<boolean> {
  if (!id) return false;
  const mode = await detectMode();
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        const result = await client.query(
          "DELETE FROM blog_posts WHERE id = $1",
          [id],
        );
        return (result.rowCount ?? 0) > 0;
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[blog-db] Postgres delete failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  const store = await readLocal();
  const before = store.posts.length;
  store.posts = store.posts.filter((p) => p.id !== id);
  await writeLocal(store);
  return store.posts.length < before;
}

export async function getStorageMode(): Promise<"postgres" | "local"> {
  return detectMode();
}
