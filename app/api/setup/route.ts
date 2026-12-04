import { NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ensures the leads table exists. Call once after deploy (or auto on first lead).
export async function GET() {
  try {
    await ensureSchema();
    return NextResponse.json({ ok: true, message: "Schema ensured" });
  } catch (err) {
    console.error("[api/setup] error:", err);
    return NextResponse.json(
      { ok: false, error: "Setup failed" },
      { status: 500 },
    );
  }
}
