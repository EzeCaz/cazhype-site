import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import {
  getAllPosts,
  seedIfEmpty,
  type BlogPost,
} from "@/lib/blog-db";
import { BlogManager } from "@/components/blog-manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminBlogPage() {
  if (!(await isAuthenticated())) {
    redirect("/admin/login");
  }
  let posts: BlogPost[] = [];
  try {
    await seedIfEmpty();
    posts = await getAllPosts();
  } catch (err) {
    console.error("[/admin/blog] failed to load posts:", err);
  }
  return <BlogManager initialPosts={posts} />;
}
