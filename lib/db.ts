// Lead storage layer.
//
// Uses Vercel Postgres when POSTGRES_URL points to a real database.
// Falls back to a local JSON-file store when Postgres is unavailable
// (e.g. in local dev / sandbox with a placeholder URL), so the app
// always works and is previewable.

import { promises as fs } from "fs";
import path from "path";

export interface LeadRow {
  id: number;
  name: string;
  email: string;
  company: string;
  website: string;
  message: string;
  source_url: string;
  form_type: string;
  ip_address: string;
  user_agent: string;
  created_at: string;
}

export interface NewLead {
  name: string;
  email: string;
  company: string;
  website: string;
  message: string;
  sourceUrl: string;
  formType: string;
  ipAddress: string;
  userAgent: string;
}

export interface ListOpts {
  search?: string;
  sort?: "newest" | "oldest";
}

// ---------- storage mode detection ----------

function postgresUrl(): string {
  return process.env.POSTGRES_URL ?? process.env.POSTGRES_PRISMA_URL ?? "";
}

function hasRealPostgres(): boolean {
  const url = postgresUrl();
  if (!url) return false;
  if (url === "postgresql://placeholder") return false;
  // A real-looking postgres URL must start with postgres(ql):// and have a host.
  if (!/^postgres(ql)?:\/\//.test(url)) return false;
  try {
    const u = new URL(url);
    return Boolean(u.hostname && u.hostname !== "placeholder");
  } catch {
    return false;
  }
}

let cachedMode: "postgres" | "local" | null = null;

async function detectMode(): Promise<"postgres" | "local"> {
  if (cachedMode) return cachedMode;
  if (!hasRealPostgres()) {
    cachedMode = "local";
    return cachedMode;
  }
  // Try a trivial query to confirm connectivity.
  try {
    const { sql } = await import("@vercel/postgres");
    await sql`SELECT 1`;
    cachedMode = "postgres";
  } catch (err) {
    console.warn("[db] Postgres unavailable, falling back to local store:", err);
    cachedMode = "local";
  }
  return cachedMode;
}

// ---------- local JSON-file store ----------

const LOCAL_DIR = path.join(process.cwd(), "data");
const LOCAL_FILE = path.join(LOCAL_DIR, "leads.json");

interface LocalStore {
  nextId: number;
  leads: LeadRow[];
}

async function readLocal(): Promise<LocalStore> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf-8");
    const parsed = JSON.parse(raw) as LocalStore;
    if (!parsed.leads) parsed.leads = [];
    if (!parsed.nextId) parsed.nextId = 1;
    return parsed;
  } catch {
    return { nextId: 1, leads: [] };
  }
}

async function writeLocal(store: LocalStore): Promise<void> {
  await fs.mkdir(LOCAL_DIR, { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(store, null, 2), "utf-8");
}

// ---------- public API ----------

export async function ensureSchema(): Promise<void> {
  const mode = await detectMode();
  if (mode !== "postgres") return;
  const { sql } = await import("@vercel/postgres");
  await sql`
    CREATE TABLE IF NOT EXISTS leads (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255),
      email VARCHAR(255),
      company VARCHAR(255),
      website VARCHAR(500),
      message TEXT,
      source_url VARCHAR(500),
      form_type VARCHAR(50),
      ip_address VARCHAR(50),
      user_agent TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `;
}

export async function createLead(input: NewLead): Promise<LeadRow> {
  const mode = await detectMode();
  if (mode === "postgres") {
    try {
      const { sql } = await import("@vercel/postgres");
      const { rows } = await sql`
        INSERT INTO leads (name, email, company, website, message, source_url, form_type, ip_address, user_agent)
        VALUES (${input.name}, ${input.email}, ${input.company}, ${input.website}, ${input.message}, ${input.sourceUrl}, ${input.formType}, ${input.ipAddress}, ${input.userAgent})
        RETURNING id, name, email, company, website, message, source_url, form_type, ip_address, user_agent, to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at;
      `;
      return rows[0] as LeadRow;
    } catch (err) {
      console.error("[db] Postgres insert failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  // local store
  const store = await readLocal();
  const row: LeadRow = {
    id: store.nextId,
    name: input.name,
    email: input.email,
    company: input.company,
    website: input.website,
    message: input.message,
    source_url: input.sourceUrl,
    form_type: input.formType,
    ip_address: input.ipAddress,
    user_agent: input.userAgent,
    created_at: new Date().toISOString(),
  };
  store.leads.push(row);
  store.nextId += 1;
  await writeLocal(store);
  return row;
}

export async function listLeads(opts: ListOpts = {}): Promise<LeadRow[]> {
  const { search = "", sort = "newest" } = opts;
  const mode = await detectMode();
  let rows: LeadRow[];
  if (mode === "postgres") {
    try {
      const { sql } = await import("@vercel/postgres");
      const like = `%${search}%`;
      // ORDER BY direction can't be a parameter; use explicit queries per case.
      const result =
        sort === "oldest"
          ? search === ""
            ? await sql`SELECT id, name, email, company, website, message, source_url, form_type, ip_address, user_agent, to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at FROM leads ORDER BY created_at ASC`
            : await sql`SELECT id, name, email, company, website, message, source_url, form_type, ip_address, user_agent, to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at FROM leads WHERE (name ILIKE ${like} OR email ILIKE ${like} OR company ILIKE ${like}) ORDER BY created_at ASC`
          : search === ""
            ? await sql`SELECT id, name, email, company, website, message, source_url, form_type, ip_address, user_agent, to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at FROM leads ORDER BY created_at DESC`
            : await sql`SELECT id, name, email, company, website, message, source_url, form_type, ip_address, user_agent, to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created_at FROM leads WHERE (name ILIKE ${like} OR email ILIKE ${like} OR company ILIKE ${like}) ORDER BY created_at DESC`;
      rows = result.rows as LeadRow[];
    } catch (err) {
      console.error("[db] Postgres list failed, falling back to local:", err);
      cachedMode = "local";
      rows = (await readLocal()).leads;
    }
  } else {
    rows = (await readLocal()).leads;
  }
  // local filtering/sorting (also applies to fallback rows)
  let out = rows.slice();
  if (search) {
    const q = search.toLowerCase();
    out = out.filter(
      (r) =>
        (r.name ?? "").toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (r.company ?? "").toLowerCase().includes(q),
    );
  }
  out.sort((a, b) => {
    const ta = new Date(a.created_at).getTime();
    const tb = new Date(b.created_at).getTime();
    return sort === "oldest" ? ta - tb : tb - ta;
  });
  return out;
}

export async function deleteLead(id: number): Promise<boolean> {
  const mode = await detectMode();
  if (mode === "postgres") {
    try {
      const { sql } = await import("@vercel/postgres");
      await sql`DELETE FROM leads WHERE id = ${id}`;
      return true;
    } catch (err) {
      console.error("[db] Postgres delete failed, falling back to local:", err);
      cachedMode = "local";
    }
  }
  const store = await readLocal();
  const before = store.leads.length;
  store.leads = store.leads.filter((r) => r.id !== id);
  await writeLocal(store);
  return store.leads.length < before;
}

export async function getStorageMode(): Promise<"postgres" | "local"> {
  return detectMode();
}
