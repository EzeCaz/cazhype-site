import { redirect } from "next/navigation";

// The marketing site root "/" is rewritten to /index.html in next.config.mjs.
// This page is a safety net: if the rewrite ever misses, redirect to the static file.
export default function RootPage() {
  redirect("/index.html");
}
