import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  deleteFile,
  getOverride,
  listFiles,
  putFile,
  renameFile,
} from "@/lib/blob-store";
import { isJsonFileName, isValidFileName } from "@/lib/defaults";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 1024 * 1024; // 1 MB

function unauthorized() {
  return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
}

function badRequest(message: string) {
  return NextResponse.json({ ok: false, error: message }, { status: 400 });
}

function unavailable(message: string) {
  return NextResponse.json({ ok: false, error: message }, { status: 503 });
}

export async function GET() {
  if (!(await isAuthenticated())) return unauthorized();
  try {
    const { files, storage } = await listFiles();
    return NextResponse.json({ ok: true, files, storage });
  } catch (err) {
    console.error("[api/admin/files] GET error:", err);
    return unavailable("File storage unavailable");
  }
}

interface PutPayload {
  name?: unknown;
  content?: unknown;
}

export async function PUT(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  let body: PutPayload;
  try {
    body = (await req.json()) as PutPayload;
  } catch {
    return badRequest("Invalid JSON body");
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const content = typeof body.content === "string" ? body.content : "";

  if (!name) return badRequest("Missing file name");
  if (!isValidFileName(name)) return badRequest("Invalid file name");
  if (content.length > MAX_BYTES) return badRequest("File exceeds 1 MB limit");
  if (isJsonFileName(name)) {
    try {
      JSON.parse(content);
    } catch {
      return badRequest("Invalid JSON content");
    }
  }

  try {
    const meta = await putFile(name, content);
    return NextResponse.json({ ok: true, file: meta });
  } catch (err) {
    console.error("[api/admin/files] PUT error:", err);
    return unavailable("Failed to store file");
  }
}

interface PatchPayload {
  name?: unknown;
  newName?: unknown;
}

export async function PATCH(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  let body: PatchPayload;
  try {
    body = (await req.json()) as PatchPayload;
  } catch {
    return badRequest("Invalid JSON body");
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const newName = typeof body.newName === "string" ? body.newName.trim() : "";
  if (!name || !newName) return badRequest("Missing name or newName");
  if (!isValidFileName(newName)) return badRequest("Invalid new file name");
  if (name === newName) return badRequest("New name must differ from current name");

  try {
    const existing = await getOverride(name);
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: "Source file does not exist" },
        { status: 404 },
      );
    }
    if (isJsonFileName(newName)) {
      try {
        JSON.parse(existing.content);
      } catch {
        return badRequest("Source content is not valid JSON; cannot rename to .json");
      }
    }
    const renamed = await renameFile(name, newName);
    return NextResponse.json({ ok: true, file: renamed });
  } catch (err) {
    console.error("[api/admin/files] PATCH error:", err);
    return unavailable("Failed to rename file");
  }
}

export async function DELETE(req: Request) {
  if (!(await isAuthenticated())) return unauthorized();
  const url = new URL(req.url);
  const name = url.searchParams.get("name") ?? "";
  if (!name) return badRequest("Missing name");
  if (!isValidFileName(name)) return badRequest("Invalid file name");
  try {
    await deleteFile(name);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/admin/files] DELETE error:", err);
    return unavailable("Failed to delete file");
  }
}
