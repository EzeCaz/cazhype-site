import { NextResponse } from "next/server";
import {
  createSessionToken,
  setSessionCookieOnResponse,
  validateCredentials,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface LoginPayload {
  email?: unknown;
  password?: unknown;
}

export async function POST(req: Request) {
  let body: LoginPayload;
  try {
    body = (await req.json()) as LoginPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "Email and password are required" },
      { status: 400 },
    );
  }

  if (!validateCredentials(email, password)) {
    return NextResponse.json(
      { ok: false, error: "Invalid credentials" },
      { status: 401 },
    );
  }

  const token = createSessionToken(email);
  const res = NextResponse.json({ ok: true });
  setSessionCookieOnResponse(res, token);
  return res;
}
