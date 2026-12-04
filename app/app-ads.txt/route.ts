import { getEffectiveFile } from "@/lib/blob-store";
import { contentTypeFor } from "@/lib/defaults";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const file = await getEffectiveFile("app-ads.txt");
  return new Response(file.content, {
    status: 200,
    headers: {
      "Content-Type": contentTypeFor("app-ads.txt"),
      "Cache-Control": "public, max-age=300, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
