# Task 3 — Blog Section + Admin Blog Manager

## Summary

Built a complete blog system for the CazHype Next.js App Router project:

- Public blog listing page (`/blog`) and post detail page (`/blog/[slug]`)
- Public, unauthenticated JSON API (`/api/blog`)
- Auth-guarded admin blog API (`/api/admin/blog`) with full CRUD
- Admin blog manager UI at `/admin/blog` (server page + client component)
- Blog database layer (`lib/blog-db.ts`) mirroring the existing `lib/db.ts`
  pattern (Postgres pool with `ssl: false`, local JSON-file fallback,
  `hasRealPostgres()` detection, `ensureSchema()`, `seedIfEmpty()`)
- "Blog" tab added to the admin shell
- Homepage (`public/index.html`) gets a new "Latest from our blog"
  auto-advancing carousel section (vanilla JS fetch to `/api/blog`) plus a
  Blog link in the footer "Company" column

## Files created

- `lib/blog-db.ts` — BlogPost type + storage layer (Postgres w/ JSON fallback)
- `lib/blog-theme.ts` — Shared dark-theme CSS string used by both blog pages
- `app/api/blog/route.ts` — Public GET endpoint (list / single-by-slug)
- `app/api/admin/blog/route.ts` — Auth-guarded GET/POST/PUT/DELETE
- `app/blog/page.tsx` — Public listing page (server component, force-dynamic)
- `app/blog/[slug]/page.tsx` — Public post detail page (server component)
- `app/admin/blog/page.tsx` — Admin page (auth gate + initial posts fetch)
- `components/blog-manager.tsx` — Client component for the admin CRUD UI

## Files modified

- `components/admin-shell.tsx` — Added "Blog" tab (Leads, Files, Blog)
- `public/index.html` —
  - Added `.blog-section` / `.blog-carousel-*` CSS rules
  - Added the `<!-- ============ BLOG CAROUSEL ============ -->` section
    right before the `<!-- ============ FOOTER ============ -->` comment
  - Added a `/blog` link to the footer "Company" column
  - Added the IIFE that fetches `/api/blog` and renders the auto-advancing
    carousel with prev/next arrows, swipe support, hover-pause and
    viewport-aware autoplay (every 4 s)

## Key design decisions

- The blog DB layer follows the exact pattern from `lib/db.ts` so the codebase
  stays consistent (Pool from `pg`, `ssl: false` for Supabase, 3 connections
  max, `cachedMode` reuse, JSON-file fallback at `data/blog-posts.json`).
- The `blog_posts` table includes an `updated_at` trigger so the timestamp
  is bumped automatically on every UPDATE.
- `seedIfEmpty()` is invoked from BOTH the public and admin blog APIs on
  every cold request. It checks `getAllPosts().length` first and only
  inserts the 14 seed posts when the table is empty.
- The public API never exposes unpublished posts (`getPublishedPosts()` plus
  a 404 guard when fetching by slug). The admin API returns everything.
- Blog pages use a self-contained dark theme scoped via a `.blog-root`
  wrapper and an injected `<style>` block. This keeps the brand colors
  consistent without polluting the global stylesheet.
- The blog logo uses the animated gradient-mask technique requested:
  `background:linear-gradient(135deg,#3677EB 0%,#4FF0F3 28%,#FF01F8 56%,#3677EB 100%)`
  with `-webkit-mask:url('/assets/cazhype-logo.png')` — applied via React
  inline style.
- The admin blog manager reuses the existing admin-shell styling tokens
  (`bg-ink`, `text-turquoise`, `grad-bg`, `focus-ring`) so it visually
  matches the Leads and Files tabs.
- The homepage carousel uses vanilla JS (no framework) since `index.html`
  is static HTML served via a rewrite. It fetches `/api/blog`, renders
  cards, handles resize, swipe, hover-pause, and only auto-advances while
  in viewport.

## Build / lint status

- `npx eslint` on all new/modified TS/TSX files → 0 errors
- `npx tsc --noEmit` → 1 pre-existing error in `app/admin/files/page.tsx`
  (not introduced by this task; `next.config.mjs` has
  `typescript.ignoreBuildErrors: true`)
- `npm run build` → ✓ Compiled successfully, all blog routes registered:
  - `/admin/blog`, `/api/admin/blog`, `/api/blog`, `/blog`, `/blog/[slug]`
