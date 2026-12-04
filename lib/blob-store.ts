// Managed-file storage layer.
//
// Uses PostgreSQL (same Supabase instance as leads) for persistence.
// Falls back to local file-system store when Postgres is unavailable
// (e.g. in local dev / sandbox).

import { promises as fs } from "fs";
import path from "path";
import { Pool } from "pg";
import { DEFAULT_FILES } from "./defaults";

const LOCAL_DIR = path.join(process.cwd(), "data", "files");

export interface ManagedFileMeta {
  name: string;
  content: string;
  updatedAt: string;
  isDefault: boolean;
}

// ---------- Postgres connection ----------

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

async function getPool(): Promise<Pool> {
  if (pool) return pool;
  pool = new Pool({
    connectionString: postgresUrl(),
    ssl: false,
    max: 3,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  });
  return pool;
}

let cachedMode: "postgres" | "local" | null = null;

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
      // Ensure managed_files table exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS managed_files (
          name VARCHAR(255) PRIMARY KEY,
          content TEXT NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);
      cachedMode = "postgres";
    } finally {
      client.release();
    }
  } catch (err) {
    console.warn("[files] Postgres unavailable, falling back to local store:", err);
    cachedMode = "local";
  }
  return cachedMode;
}

// ---------- local file-system store ----------

function localPath(name: string): string {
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
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        const { rows } = await client.query(
          "SELECT name, content, to_char(updated_at, 'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') as updated_at FROM managed_files WHERE name = $1",
          [name],
        );
        if (rows.length === 0) return null;
        return {
          name: rows[0].name,
          content: rows[0].content,
          updatedAt: rows[0].updated_at,
          isDefault: false,
        };
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[files] Postgres getOverride failed, falling back to local:", err);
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
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        await client.query(
          `INSERT INTO managed_files (name, content, updated_at)
           VALUES ($1, $2, CURRENT_TIMESTAMP)
           ON CONFLICT (name) DO UPDATE SET content = $2, updated_at = CURRENT_TIMESTAMP`,
          [name, content],
        );
        return {
          name,
          content,
          updatedAt: new Date().toISOString(),
          isDefault: false,
        };
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[files] Postgres putFile failed, falling back to local:", err);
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
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        await client.query("DELETE FROM managed_files WHERE name = $1", [name]);
        return;
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[files] Postgres deleteFile failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  await deleteLocalFile(name);
}

/** List all managed files (defaults + overrides), with effective content. */
export async function listFiles(): Promise<{
  files: ManagedFileMeta[];
  storage: "postgres" | "local";
}> {
  const mode = await detectMode();
  let overrideNames: string[] = [];
  if (mode === "postgres") {
    try {
      const p = await getPool();
      const client = await p.connect();
      try {
        const { rows } = await client.query("SELECT name FROM managed_files ORDER BY name");
        overrideNames = rows.map((r) => r.name);
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("[files] Postgres list failed:", err);
      overrideNames = [];
    }
  } else {
    overrideNames = await listLocalOverrides();
  }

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

export async function getStorageMode(): Promise<"postgres" | "local"> {
  return detectMode();
}
