// Managed-file storage layer.
//
// Uses Vercel Blob when BLOB_READ_WRITE_TOKEN is a real token.
// Falls back to a local file-system store when Blob is unavailable
// (e.g. in local dev / sandbox with a placeholder token).

import { promises as fs } from "fs";
import path from "path";
import type { ListBlobResult } from "@vercel/blob";
import { DEFAULT_FILES } from "./defaults";

const PREFIX = "managed/";
const LOCAL_DIR = path.join(process.cwd(), "data", "files");

export interface ManagedFileMeta {
  name: string;
  content: string;
  updatedAt: string;
  isDefault: boolean;
}

function hasRealBlob(): boolean {
  const token = process.env.BLOB_READ_WRITE_TOKEN ?? "";
  if (!token) return false;
  if (token === "placeholder") return false;
  // Vercel Blob tokens are long; a placeholder is short.
  return token.length > 20;
}

let cachedMode: "blob" | "local" | null = null;

async function detectMode(): Promise<"blob" | "local"> {
  if (cachedMode) return cachedMode;
  if (!hasRealBlob()) {
    cachedMode = "local";
    return cachedMode;
  }
  // Probe: try a list with a tiny prefix. If it throws, fall back.
  try {
    const { list } = await import("@vercel/blob");
    await list({ prefix: PREFIX, limit: 1 });
    cachedMode = "blob";
  } catch (err) {
    console.warn("[blob] Vercel Blob unavailable, falling back to local store:", err);
    cachedMode = "local";
  }
  return cachedMode;
}

// ---------- local file-system store ----------

function localPath(name: string): string {
  // name is validated by caller (alphanum + . _ -); safe as a filename.
  return path.join(LOCAL_DIR, name);
}

async function readLocalFile(name: string): Promise<ManagedFileMeta | null> {
  try {
    const p = localPath(name);
    const content = await fs.readFile(p, "utf-8");
    const stat = await fs.stat(p);
    return {
      name,
      content,
      updatedAt: stat.mtime.toISOString(),
      isDefault: false,
    };
  } catch {
    return null;
  }
}

async function writeLocalFile(name: string, content: string): Promise<void> {
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(localPath(name), content, "utf-8");
}

async function deleteLocalFile(name: string): Promise<void> {
  try {
    await fs.unlink(localPath(name));
  } catch {
    /* ignore */
  }
}

async function listLocalOverrides(): Promise<string[]> {
  try {
    const entries = await fs.readdir(LOCAL_DIR);
    return entries.filter((n) => /^[A-Za-z0-9._-]+$/.test(n));
  } catch {
    return [];
  }
}

// ---------- public API ----------

/** Get an override file (if any). Returns null when no override exists. */
export async function getOverride(name: string): Promise<ManagedFileMeta | null> {
  const mode = await detectMode();
  if (mode === "blob") {
    try {
      const { head } = await import("@vercel/blob");
      const meta = await head(`${PREFIX}${name}`);
      if (!meta) return null;
      const res = await fetch(meta.url);
      const content = await res.text();
      return {
        name,
        content,
        updatedAt: meta.uploadedAt.toISOString(),
        isDefault: false,
      };
    } catch (err) {
      console.error("[blob] getOverride failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  return readLocalFile(name);
}

/** Get the effective file (override or default). */
export async function getEffectiveFile(name: string): Promise<ManagedFileMeta> {
  const override = await getOverride(name);
  if (override) return override;
  const def = DEFAULT_FILES[name];
  return {
    name,
    content: def ?? "",
    updatedAt: new Date(0).toISOString(),
    isDefault: true,
  };
}

/** Upsert an override file. */
export async function putFile(name: string, content: string): Promise<ManagedFileMeta> {
  const mode = await detectMode();
  if (mode === "blob") {
    try {
      const { put } = await import("@vercel/blob");
      await put(`${PREFIX}${name}`, content, {
        access: "public",
        addRandomSuffix: false,
        contentType: name.endsWith(".json")
          ? "application/json; charset=utf-8"
          : "text/plain; charset=utf-8",
      });
      return {
        name,
        content,
        updatedAt: new Date().toISOString(),
        isDefault: false,
      };
    } catch (err) {
      console.error("[blob] putFile failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  await writeLocalFile(name, content);
  const meta = await readLocalFile(name);
  return meta ?? { name, content, updatedAt: new Date().toISOString(), isDefault: false };
}

/** Rename an override file. Returns the new meta or null if the source didn't exist. */
export async function renameFile(name: string, newName: string): Promise<ManagedFileMeta | null> {
  const existing = await getOverride(name);
  if (!existing) return null;
  await putFile(newName, existing.content);
  await deleteFile(name);
  return getOverride(newName);
}

/** Delete an override (restores default). */
export async function deleteFile(name: string): Promise<void> {
  const mode = await detectMode();
  if (mode === "blob") {
    try {
      const { head, del } = await import("@vercel/blob");
      const meta = await head(`${PREFIX}${name}`);
      if (meta) {
        await del(meta.url);
      }
      return;
    } catch (err) {
      console.error("[blob] deleteFile failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  await deleteLocalFile(name);
}

/** List all managed files (defaults + overrides), with effective content. */
export async function listFiles(): Promise<{
  files: ManagedFileMeta[];
  storage: "blob" | "local";
}> {
  const mode = await detectMode();
  const overrideNames =
    mode === "blob"
      ? await listBlobOverrides()
      : await listLocalOverrides();

  const map = new Map<string, ManagedFileMeta>();
  // Defaults first
  for (const name of Object.keys(DEFAULT_FILES)) {
    map.set(name, {
      name,
      content: DEFAULT_FILES[name],
      updatedAt: new Date(0).toISOString(),
      isDefault: true,
    });
  }
  // Overrides (and any custom files)
  for (const name of overrideNames) {
    const ov = await getOverride(name);
    if (ov) {
      map.set(name, ov);
    } else {
      map.set(name, {
        name,
        content: "",
        updatedAt: new Date(0).toISOString(),
        isDefault: false,
      });
    }
  }
  const files = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  return { files, storage: mode };
}

async function listBlobOverrides(): Promise<string[]> {
  try {
    const mod = await import("@vercel/blob");
    const list = mod.list;
    const out: string[] = [];
    let cursor: string | undefined = undefined;
    let hasMore = false;
    do {
      const res: ListBlobResult = await list({ prefix: PREFIX, cursor, limit: 1000 });
      for (const b of res.blobs) {
        const name = b.pathname.startsWith(PREFIX)
          ? b.pathname.slice(PREFIX.length)
          : b.pathname;
        if (name) out.push(name);
      }
      cursor = res.cursor;
      hasMore = res.hasMore;
    } while (hasMore && cursor);
    return out;
  } catch (err) {
    console.error("[blob] list failed:", err);
    return [];
  }
}

export async function getStorageMode(): Promise<"blob" | "local"> {
  return detectMode();
}
