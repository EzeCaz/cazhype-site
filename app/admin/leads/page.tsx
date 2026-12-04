import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import { getStorageMode, listLeads, type LeadRow } from "@/lib/db";
import { LeadsDashboard } from "@/components/leads-dashboard";

export const dynamic = "force-dynamic";

export default async function AdminLeadsPage() {
  if (!(await isAuthenticated())) {
    redirect("/admin/login");
  }
  const leads = await listLeads({ sort: "newest" });
  const storage = await getStorageMode();
  return <LeadsDashboard initialLeads={leads as LeadRow[]} storage={storage} />;
}
