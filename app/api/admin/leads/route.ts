import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { deleteLead, listLeads } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
}

export async function GET(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  const url = new URL(req.url);
  const search = url.searchParams.get("search") ?? "";
  const sort = (url.searchParams.get("sort") === "oldest" ? "oldest" : "newest") as
    | "newest"
    | "oldest";
  try {
    const leads = await listLeads({ search, sort });
    return NextResponse.json({ ok: true, leads });
  } catch (err) {
    console.error("[api/admin/leads] list error:", err);
    return NextResponse.json({ ok: false, error: "Failed to list leads" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  const url = new URL(req.url);
  const idStr = url.searchParams.get("id");
  if (!idStr) {
    return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 });
  }
  const id = Number(idStr);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  }
  try {
    const deleted = await deleteLead(id);
    return NextResponse.json({ ok: deleted });
  } catch (err) {
    console.error("[api/admin/leads] delete error:", err);
    return NextResponse.json({ ok: false, error: "Failed to delete lead" }, { status: 500 });
  }
}
