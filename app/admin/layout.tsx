import { isAuthenticated } from "@/lib/auth";
import { AdminShell } from "@/components/admin-shell";

export const dynamic = "force-dynamic";

// Shared shell for all /admin/* pages.
// Auth gate: when authenticated, render the admin shell (header + tabs).
// When NOT authenticated, render children bare so /admin/login can show its
// standalone centered form. Individual server pages (leads, files) also
// enforce authentication and redirect to /admin/login.
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authed = await isAuthenticated();
  if (!authed) {
    return <div className="min-h-screen">{children}</div>;
  }
  return (
    <div className="min-h-screen flex flex-col">
      <AdminShell>{children}</AdminShell>
    </div>
  );
}
