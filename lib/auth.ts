import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export const SESSION_COOKIE = "cazhype_admin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getJwtSecret(): string {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) {
    throw new Error("ADMIN_JWT_SECRET is not set");
  }
  return secret;
}

export interface SessionPayload {
  email: string;
  iat?: number;
  exp?: number;
}

/** Create a signed JWT session token for the given admin email. */
export function createSessionToken(email: string): string {
  const secret = getJwtSecret();
  return jwt.sign({ email }, secret, {
    expiresIn: SESSION_MAX_AGE_SECONDS,
  });
}

/** Verify a session token. Returns the payload or null. */
export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  try {
    const secret = getJwtSecret();
    const payload = jwt.verify(token, secret) as SessionPayload;
    return payload && payload.email ? payload : null;
  } catch {
    return null;
  }
}

/** Set the session cookie on a Response-like object (used in route handlers). */
export function setSessionCookieOnResponse(res: Response, token: string): void {
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
}

/** Clear the session cookie on a Response-like object. */
export function clearSessionCookieOnResponse(res: Response): void {
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`,
  );
}

/**
 * Check whether the current request is authenticated.
 * Works in both route handlers and server components (async cookies).
 */
export async function isAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token) !== null;
}

/** Returns the session payload if authenticated, else null. */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

/** Validate admin credentials against env vars. */
export function validateCredentials(email: string, password: string): boolean {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return false;
  return email === adminEmail && password === adminPassword;
}
