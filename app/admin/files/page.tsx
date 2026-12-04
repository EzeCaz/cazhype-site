import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import { listFiles, type ManagedFileMeta } from "@/lib/blob-store";
import { FilesManager } from "@/components/files-manager";

export const dynamic = "force-dynamic";

export default async function AdminFilesPage() {
  if (!(await isAuthenticated())) {
    redirect("/admin/login");
  }
  const { files, storage } = await listFiles();
  return <FilesManager initialFiles={files as ManagedFileMeta[]} storage={storage} />;
}
