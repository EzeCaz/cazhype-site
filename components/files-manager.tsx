"use client";

import { useEffect, useMemo, useState } from "react";
import type { ManagedFileMeta } from "@/lib/blob-store";
import { isJsonFileName, isValidFileName } from "@/lib/defaults";

interface Props {
  initialFiles: ManagedFileMeta[];
  storage: "blob" | "local";
}

const MAX_BYTES = 1024 * 1024;

function formatDate(iso: string): string {
  if (!iso) return "default";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()) || d.getTime() === 0) return "default";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function FilesManager({ initialFiles, storage }: Props) {
  const [files, setFiles] = useState<ManagedFileMeta[]>(initialFiles);
  const [selected, setSelected] = useState<string>(
    initialFiles[0]?.name ?? "ads.txt",
  );
  const [draft, setDraft] = useState<string>("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const current = useMemo(
    () => files.find((f) => f.name === selected) ?? null,
    [files, selected],
  );

  // When selection changes, load its content into the draft.
  useEffect(() => {
    if (current) {
      setDraft(current.content);
      setDirty(false);
      setError(null);
      setNotice(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, current?.name]);

  function selectFile(name: string) {
    if (dirty && !confirm("Discard unsaved changes to the current file?")) return;
    setSelected(name);
  }

  function onDraftChange(value: string) {
    setDraft(value);
    setDirty(value !== (current?.content ?? ""));
  }

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/files", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        files?: ManagedFileMeta[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to load files");
        return;
      }
      setFiles(data.files ?? []);
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!current) return;
    if (draft.length > MAX_BYTES) {
      setError("File exceeds 1 MB limit");
      return;
    }
    if (isJsonFileName(current.name)) {
      try {
        JSON.parse(draft);
      } catch {
        setError("Invalid JSON content");
        return;
      }
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/files", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: current.name, content: draft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        file?: ManagedFileMeta;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to save");
        return;
      }
      setNotice("Saved");
      setDirty(false);
      setFiles((prev) =>
        prev.map((f) => (f.name === current.name ? { ...data.file!, name: current.name } : f)),
      );
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function restoreDefault() {
    if (!current) return;
    if (!confirm(`Remove the override for ${current.name} and restore the default?`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/files?name=${encodeURIComponent(current.name)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to restore default");
        return;
      }
      setNotice("Override removed — default restored");
      await refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  function startRename() {
    if (!current) return;
    setRenameValue(current.name);
    setRenaming(true);
  }

  async function confirmRename() {
    if (!current) return;
    const target = renameValue.trim();
    if (!target) {
      setRenaming(false);
      return;
    }
    if (target === current.name) {
      setRenaming(false);
      return;
    }
    if (!isValidFileName(target)) {
      setError("Invalid file name (letters, digits, . _ - only)");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/files", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: current.name, newName: target }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        file?: ManagedFileMeta;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to rename");
        setBusy(false);
        return;
      }
      setRenaming(false);
      await refresh();
      setSelected(target);
      setNotice("Renamed");
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function createFile() {
    const name = newName.trim();
    if (!name) {
      setCreating(false);
      return;
    }
    if (!isValidFileName(name)) {
      setError("Invalid file name (letters, digits, . _ - only)");
      return;
    }
    if (files.some((f) => f.name === name)) {
      setError("A file with that name already exists");
      return;
    }
    const initialContent = isJsonFileName(name) ? "{}" : "";
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/files", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, content: initialContent }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        file?: ManagedFileMeta;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to create file");
        setBusy(false);
        return;
      }
      setNewName("");
      setCreating(false);
      await refresh();
      setSelected(name);
      setNotice("File created");
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  const isReserved = current
    ? ["ads.txt", "app-ads.txt", "sellers.json"].includes(current.name)
    : false;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Files</h1>
          <p className="mt-1 text-sm text-white/50">
            Manage programmatic disclosure files served at{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-turquoise">
              /ads.txt
            </code>
            ,{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-turquoise">
              /app-ads.txt
            </code>
            ,{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-turquoise">
              /sellers.json
            </code>{" "}
            and custom files.{" "}
            <span className="font-mono text-[11px] uppercase tracking-wider text-turquoise/80">
              {storage} storage
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCreating(true)}
            className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 hover:text-white focus-ring"
          >
            New file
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

      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        {/* file list */}
        <aside className="rounded-2xl border border-white/10 bg-white/[0.02] p-2">
          <div className="max-h-[70vh] overflow-auto">
            <ul className="space-y-1 p-1">
              {files.map((f) => {
                const active = f.name === selected;
                return (
                  <li key={f.name}>
                    <button
                      onClick={() => selectFile(f.name)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition focus-ring ${
                        active
                          ? "bg-turquoise/10 text-turquoise"
                          : "text-white/75 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className="truncate font-mono">{f.name}</span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                          f.isDefault
                            ? "bg-white/10 text-white/50"
                            : "bg-magenta/15 text-magenta"
                        }`}
                      >
                        {f.isDefault ? "default" : "override"}
                      </span>
                    </button>
                  </li>
                );
              })}
              {files.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-white/40">No files</li>
              )}
            </ul>
          </div>
        </aside>

        {/* editor */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
          {current ? (
            <div className="flex h-full flex-col">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="min-w-0 flex-1">
                  {renaming ? (
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void confirmRename();
                          if (e.key === "Escape") setRenaming(false);
                        }}
                        className="w-full max-w-xs rounded-lg border border-turquoise/50 bg-black/30 px-3 py-1.5 font-mono text-sm text-white focus:outline-none focus:ring-2 focus:ring-turquoise/20"
                      />
                      <button
                        onClick={confirmRename}
                        disabled={busy}
                        className="rounded-lg grad-bg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 focus-ring"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setRenaming(false)}
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:text-white focus-ring"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h2 className="truncate font-mono text-lg font-semibold text-white">
                        {current.name}
                      </h2>
                      <button
                        onClick={startRename}
                        disabled={busy}
                        className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/60 transition hover:border-white/30 hover:text-white disabled:opacity-50 focus-ring"
                      >
                        Rename
                      </button>
                    </div>
                  )}
                  <p className="mt-1 text-xs text-white/40">
                    {current.isDefault ? "Built-in default" : "Override"} · updated{" "}
                    {formatDate(current.updatedAt)} · served at{" "}
                    <a
                      href={`/${current.name}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-turquoise/80 underline-offset-2 hover:underline"
                    >
                      /{current.name}
                    </a>
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {!current.isDefault && (
                    <button
                      onClick={restoreDefault}
                      disabled={busy}
                      className="rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white/70 transition hover:border-white/30 hover:text-white disabled:opacity-50 focus-ring"
                      title="Remove override and restore default"
                    >
                      Restore default
                    </button>
                  )}
                  <button
                    onClick={save}
                    disabled={busy || !dirty}
                    className="rounded-lg grad-bg px-4 py-2 text-sm font-semibold text-white shadow transition hover:opacity-95 disabled:opacity-40 focus-ring"
                  >
                    {busy ? "Saving…" : "Save"}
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

              <textarea
                value={draft}
                onChange={(e) => onDraftChange(e.target.value)}
                spellCheck={false}
                className="min-h-[420px] flex-1 resize-y rounded-lg border border-white/15 bg-black/40 p-3 font-mono text-[13px] leading-relaxed text-white/90 transition focus:border-turquoise focus:outline-none focus:ring-2 focus:ring-turquoise/20"
                placeholder={isReserved ? "Edit this file's content…" : "Enter file content…"}
              />
              <div className="mt-2 flex items-center justify-between text-xs text-white/40">
                <span>{draft.length.toLocaleString()} chars</span>
                <span>{dirty ? "Unsaved changes" : "Saved"}</span>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[300px] items-center justify-center text-white/40">
              Select a file to edit
            </div>
          )}
        </section>
      </div>

      {/* new file modal */}
      {creating && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => !busy && setCreating(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-ink-2 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-bold">Create new file</h2>
            <p className="mt-2 text-sm text-white/60">
              Enter a file name (letters, digits, dots, dashes, underscores only).
            </p>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void createFile();
                if (e.key === "Escape") setCreating(false);
              }}
              placeholder="prebid.json"
              className="mt-4 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm text-white placeholder-white/30 focus:border-turquoise focus:outline-none focus:ring-2 focus:ring-turquoise/20"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setCreating(false)}
                disabled={busy}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 disabled:opacity-50 focus-ring"
              >
                Cancel
              </button>
              <button
                onClick={createFile}
                disabled={busy}
                className="rounded-lg grad-bg px-3.5 py-2 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50 focus-ring"
              >
                {busy ? "Creating…" : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
