import { NextResponse } from "next/server";
import { createLead, ensureSchema } from "@/lib/db";
import { sendLeadNotification } from "@/lib/email";
import { getClientIp, rateLimitOk, rateLimitRemaining } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface LeadPayload {
  name?: unknown;
  email?: unknown;
  company?: unknown;
  website?: unknown;
  message?: unknown;
  sourceUrl?: unknown;
  formType?: unknown;
}

function asString(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

export async function POST(req: Request) {
  let body: LeadPayload;
  try {
    body = (await req.json()) as LeadPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const name = asString(body.name).trim();
  const email = asString(body.email).trim();
  const company = asString(body.company).trim();
  const website = asString(body.website).trim();
  const message = asString(body.message).trim();
  const sourceUrl = asString(body.sourceUrl).trim();
  const formType = asString(body.formType).trim() === "spo-report" ? "spo-report" : "contact";

  if (!name || !email) {
    return NextResponse.json(
      { ok: false, error: "Name and email are required" },
      { status: 400 },
    );
  }
  // basic email sanity check
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { ok: false, error: "A valid email is required" },
      { status: 400 },
    );
  }

  const ip = getClientIp(req);
  if (!rateLimitOk(ip)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many submissions. Please try again later.",
        retryAfterSeconds: 3600,
      },
      { status: 429 },
    );
  }

  const userAgent = req.headers.get("user-agent") ?? "";

  try {
    await ensureSchema();
    const row = await createLead({
      name,
      email,
      company,
      website,
      message,
      sourceUrl,
      formType,
      ipAddress: ip,
      userAgent,
    });

    // fire-and-forget email notification (must never block the response)
    void sendLeadNotification({
      name,
      email,
      company,
      website,
      message,
      sourceUrl,
      formType,
      ipAddress: ip,
      userAgent,
      createdAt: row.created_at,
    });

    return NextResponse.json({
      ok: true,
      id: row.id,
      remaining: rateLimitRemaining(ip),
    });
  } catch (err) {
    console.error("[api/leads] Failed to store lead:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { ok: false, error: "Failed to store lead", detail: msg },
      { status: 500 },
    );
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/leads",
    methods: ["POST"],
  });
}
