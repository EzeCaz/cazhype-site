import { getEffectiveFile } from "@/lib/blob-store";
import { contentTypeFor, DEFAULT_FILES, isValidFileName } from "@/lib/defaults";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Serves any managed file by exact name (single path segment).
// Reserved names (ads.txt, app-ads.txt, sellers.json) have their own
// explicit route handlers and are never reached here.
const RESERVED = new Set(["ads.txt", "app-ads.txt", "sellers.json"]);

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ managed: string }> },
) {
  const { managed } = await ctx.params;
  const name = decodeURIComponent(managed ?? "");

  if (!name || RESERVED.has(name) || !isValidFileName(name)) {
    return new Response("Not found", { status: 404 });
  }

  // Only serve files that are either a known default or have an override.
  const file = await getEffectiveFile(name);
  if (!file.content && !DEFAULT_FILES[name] && file.isDefault) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(file.content, {
    status: 200,
    headers: {
      "Content-Type": contentTypeFor(name),
      "Cache-Control": "public, max-age=300, must-revalidate",
      "X-Content-Type-Options": "nosniff",
      ...(name.endsWith(".json")
        ? { "Access-Control-Allow-Origin": "*" }
        : {}),
    },
  });
}
