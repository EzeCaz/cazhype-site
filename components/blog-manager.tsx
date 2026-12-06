"use client";

import { useEffect, useMemo, useState } from "react";
import type { BlogPost } from "@/lib/blog-db";

interface Props {
  initialPosts: BlogPost[];
}

interface EditorState {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  tags: string; // comma-separated
  cta: string;
  author: string;
  date: string; // YYYY-MM-DD
  dayNumber: string;
  postType: string;
  coverImage: string;
  hasVideo: boolean;
  published: boolean;
}

const POST_TYPES = ["IMAGE", "VIDEO", "CAROUSEL", "DOCUMENT"];

function emptyEditor(): EditorState {
  return {
    id: "",
    slug: "",
    title: "",
    excerpt: "",
    body: "",
    tags: "",
    cta: "",
    author: "Cazhype",
    date: new Date().toISOString().slice(0, 10),
    dayNumber: "",
    postType: "IMAGE",
    coverImage: "",
    hasVideo: false,
    published: true,
  };
}

function postToEditor(p: BlogPost): EditorState {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    body: p.body,
    tags: (p.tags || []).join(", "),
    cta: p.cta,
    author: p.author,
    date: (p.date || "").slice(0, 10),
    dayNumber: p.dayNumber != null ? String(p.dayNumber) : "",
    postType: p.postType || "IMAGE",
    coverImage: p.coverImage,
    hasVideo: p.hasVideo,
    published: p.published,
  };
}

function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function coverSrc(p: BlogPost): string {
  if (!p.coverImage) return "";
  return p.coverImage.startsWith("/") ? p.coverImage : "/" + p.coverImage;
}

export function BlogManager({ initialPosts }: Props) {
  const [posts, setPosts] = useState<BlogPost[]>(initialPosts);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialPosts[0]?.id ?? null,
  );
  const [draft, setDraft] = useState<EditorState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const selected = useMemo(
    () => posts.find((p) => p.id === selectedId) ?? null,
    [posts, selectedId],
  );

  // When selection changes, load its content into the draft.
  useEffect(() => {
    if (creatingNew) {
      setDraft(emptyEditor());
      setDirty(false);
      setError(null);
      setNotice(null);
      return;
    }
    if (selected) {
      setDraft(postToEditor(selected));
      setDirty(false);
      setError(null);
      setNotice(null);
    } else {
      setDraft(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, creatingNew]);

  function selectPost(id: string) {
    if (dirty && !confirm("Discard unsaved changes?")) return;
    setCreatingNew(false);
    setSelectedId(id);
  }

  function startNew() {
    if (dirty && !confirm("Discard unsaved changes?")) return;
    setCreatingNew(true);
    setSelectedId(null);
  }

  function onField<K extends keyof EditorState>(key: K, value: EditorState[K]) {
    if (!draft) return;
    setDraft({ ...draft, [key]: value });
    setDirty(true);
  }

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/blog", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        posts?: BlogPost[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to load posts");
        return;
      }
      setPosts(data.posts ?? []);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!draft) return;
    if (!draft.slug.trim()) {
      setError("Slug is required");
      return;
    }
    if (!draft.title.trim()) {
      setError("Title is required");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const tags = draft.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const dayNum =
        draft.dayNumber.trim() === ""
          ? null
          : Number(draft.dayNumber);
      const payload = {
        slug: draft.slug.trim(),
        title: draft.title.trim(),
        excerpt: draft.excerpt,
        body: draft.body,
        tags,
        cta: draft.cta,
        author: draft.author,
        date: draft.date,
        dayNumber: dayNum,
        postType: draft.postType,
        coverImage: draft.coverImage,
        hasVideo: draft.hasVideo,
        published: draft.published,
      };

      let res: Response;
      if (creatingNew || !draft.id) {
        res = await fetch("/api/admin/blog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch("/api/admin/blog", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: draft.id, ...payload }),
        });
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: BlogPost;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to save");
        return;
      }
      const saved = data.post!;
      setPosts((prev) => {
        const idx = prev.findIndex((p) => p.id === saved.id);
        if (idx === -1) return [saved, ...prev];
        const copy = prev.slice();
        copy[idx] = saved;
        return copy;
      });
      setSelectedId(saved.id);
      setCreatingNew(false);
      setDirty(false);
      setNotice("Saved");
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/blog?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to delete");
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== id));
      if (selectedId === id) setSelectedId(null);
      setConfirmDelete(null);
      setNotice("Post deleted");
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Blog
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Manage blog posts published at{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-turquoise">
              /blog
            </code>
            . {posts.length} post{posts.length === 1 ? "" : "s"} total ·{" "}
            {posts.filter((p) => p.published).length} published
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={startNew}
            className="rounded-lg grad-bg px-3.5 py-2 text-sm font-semibold text-white transition hover:opacity-95 focus-ring"
          >
            New post
          </button>
          <button
            onClick={refresh}
            disabled={busy}
            className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 hover:text-white disabled:opacity-50 focus-ring"
          >
            {busy ? "Working…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* post list */}
        <aside className="rounded-2xl border border-white/10 bg-white/[0.02] p-2">
          <div className="max-h-[72vh] overflow-auto">
            <ul className="space-y-1 p-1">
              {posts.map((p) => {
                const active =
                  !creatingNew && p.id === selectedId;
                const src = coverSrc(p);
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => selectPost(p.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition focus-ring ${
                        active
                          ? "bg-turquoise/10 text-turquoise"
                          : "text-white/75 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span
                        className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-white/10 bg-ink-3"
                        aria-hidden="true"
                      >
                        {src ? (
                          p.hasVideo ? (
                            <video
                              src={src}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={src}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          )
                        ) : (
                          <span className="block h-full w-full bg-gradient-to-br from-blue/40 to-magenta/30" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {p.title || "(untitled)"}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[10px] text-white/40">
                          {formatDate(p.date)} · {p.author || "—"}
                        </span>
                      </span>
                      {!p.published && (
                        <span
                          title="Unpublished"
                          className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/50"
                        >
                          draft
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
              {posts.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-white/40">
                  No posts yet — click <b>New post</b> to create one.
                </li>
              )}
            </ul>
          </div>
        </aside>

        {/* editor */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
          {draft ? (
            <div className="flex h-full flex-col">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-lg font-semibold text-white">
                    {creatingNew
                      ? "New post"
                      : draft.title || "(untitled)"}
                  </h2>
                  <p className="mt-1 text-xs text-white/40">
                    {creatingNew
                      ? "Create a new blog post"
                      : `Editing · last updated ${formatDate(
                          selected?.updatedAt || "",
                        )}`}
                    {selected?.slug && !creatingNew && (
                      <>
                        {" · "}
                        <a
                          href={`/blog/${selected.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-turquoise/80 underline-offset-2 hover:underline"
                        >
                          view live
                        </a>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {!creatingNew && selected && (
                    <button
                      onClick={() => setConfirmDelete(selected.id)}
                      disabled={busy}
                      className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50 focus-ring"
                    >
                      Delete
                    </button>
                  )}
                  <button
                    onClick={save}
                    disabled={busy || !dirty}
                    className="rounded-lg grad-bg px-4 py-2 text-sm font-semibold text-white shadow transition hover:opacity-95 disabled:opacity-40 focus-ring"
                  >
                    {busy ? "Saving…" : creatingNew ? "Create" : "Save"}
                  </button>
                </div>
              </div>

              {error && (
                <div className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
                  {error}
                </div>
              )}
              {notice && !error && (
                <div className="mb-3 rounded-lg border border-turquoise/40 bg-turquoise/10 px-3.5 py-2.5 text-sm text-turquoise">
                  {notice}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title" full>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => onField("title", e.target.value)}
                    className={inputClass}
                    placeholder="Post title"
                  />
                </Field>
                <Field label="Slug">
                  <input
                    type="text"
                    value={draft.slug}
                    onChange={(e) => onField("slug", e.target.value)}
                    className={`${inputClass} font-mono`}
                    placeholder="my-post-slug"
                  />
                </Field>
                <Field label="Author">
                  <input
                    type="text"
                    value={draft.author}
                    onChange={(e) => onField("author", e.target.value)}
                    className={inputClass}
                    placeholder="Cazhype"
                  />
                </Field>
                <Field label="Date">
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => onField("date", e.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field label="Day number">
                  <input
                    type="number"
                    value={draft.dayNumber}
                    onChange={(e) => onField("dayNumber", e.target.value)}
                    className={inputClass}
                    placeholder="e.g. 1"
                  />
                </Field>
                <Field label="Post type">
                  <select
                    value={draft.postType}
                    onChange={(e) => onField("postType", e.target.value)}
                    className={inputClass}
                  >
                    {POST_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Cover image URL" full>
                  <input
                    type="text"
                    value={draft.coverImage}
                    onChange={(e) => onField("coverImage", e.target.value)}
                    className={`${inputClass} font-mono`}
                    placeholder="assets/blog/my-post.jpg"
                  />
                </Field>
                <Field label="Tags (comma-separated)" full>
                  <input
                    type="text"
                    value={draft.tags}
                    onChange={(e) => onField("tags", e.target.value)}
                    className={inputClass}
                    placeholder="ai, programmatic, gaming"
                  />
                </Field>
                <Field label="Excerpt" full>
                  <textarea
                    value={draft.excerpt}
                    onChange={(e) => onField("excerpt", e.target.value)}
                    className={`${inputClass} min-h-[80px] resize-y`}
                    placeholder="One-line summary used on cards and previews"
                  />
                </Field>
                <Field label="Body (paragraphs split on blank lines)" full>
                  <textarea
                    value={draft.body}
                    onChange={(e) => onField("body", e.target.value)}
                    className={`${inputClass} min-h-[320px] resize-y font-mono text-[13px] leading-relaxed`}
                    placeholder={"First paragraph.\n\nSecond paragraph.\n\nThird paragraph."}
                  />
                </Field>
                <Field label="CTA text" full>
                  <input
                    type="text"
                    value={draft.cta}
                    onChange={(e) => onField("cta", e.target.value)}
                    className={inputClass}
                    placeholder="Talk to our team"
                  />
                </Field>
                <Field label="Options" full>
                  <div className="flex flex-wrap items-center gap-5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/80">
                      <input
                        type="checkbox"
                        checked={draft.published}
                        onChange={(e) =>
                          onField("published", e.target.checked)
                        }
                        className="h-4 w-4 accent-turquoise"
                      />
                      Published
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/80">
                      <input
                        type="checkbox"
                        checked={draft.hasVideo}
                        onChange={(e) =>
                          onField("hasVideo", e.target.checked)
                        }
                        className="h-4 w-4 accent-turquoise"
                      />
                      Has video (cover image is a video file)
                    </label>
                  </div>
                </Field>
              </div>

              {/* Live preview */}
              {draft.coverImage && (
                <div className="mt-5">
                  <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-turquoise">
                    Cover preview
                  </div>
                  <div className="overflow-hidden rounded-lg border border-white/10 bg-black/30">
                    {draft.hasVideo ? (
                      <video
                        src={
                          draft.coverImage.startsWith("/")
                            ? draft.coverImage
                            : "/" + draft.coverImage
                        }
                        muted
                        loop
                        playsInline
                        controls
                        className="max-h-72 w-full object-contain"
                      />
                    ) : (
                      <img
                        src={
                          draft.coverImage.startsWith("/")
                            ? draft.coverImage
                            : "/" + draft.coverImage
                        }
                        alt="Cover preview"
                        className="max-h-72 w-full object-contain"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full min-h-[300px] items-center justify-center text-white/40">
              Select a post to edit, or click <b className="mx-1">New post</b>
            </div>
          )}
        </section>
      </div>

      {/* delete confirmation modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => !busy && setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-ink-2 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-bold">Delete this post?</h2>
            <p className="mt-2 text-sm text-white/60">
              This action cannot be undone. The post will be permanently removed
              from the blog.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                disabled={busy}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 disabled:opacity-50 focus-ring"
              >
                Cancel
              </button>
              <button
                onClick={() => remove(confirmDelete)}
                disabled={busy}
                className="rounded-lg bg-red-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-50 focus-ring"
              >
                {busy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 transition focus:border-turquoise focus:outline-none focus:ring-2 focus:ring-turquoise/20";

function Field({
  label,
  full,
  children,
}: {
  label: string;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-turquoise">
        {label}
      </label>
      {children}
    </div>
  );
}
