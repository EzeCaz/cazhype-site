import { getEffectiveFile } from "@/lib/blob-store";
import { contentTypeFor } from "@/lib/defaults";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const file = await getEffectiveFile("sellers.json");
  return new Response(file.content, {
    status: 200,
    headers: {
      "Content-Type": contentTypeFor("sellers.json"),
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300, must-revalidate",
    },
  });
}

// Respond to CORS preflight.
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Max-Age": "86400",
    },
  });
}
