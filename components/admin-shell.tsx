"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

const NAV = [
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/files", label: "Files" },
  { href: "/admin/blog", label: "Blog" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/admin/leads" className="flex items-center gap-2.5 focus-ring rounded-lg">
              <BrandLogo />
              <span className="font-display text-lg font-bold tracking-tight">CazHype</span>
              <span className="ml-1 rounded-md border border-turquoise/40 bg-turquoise/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-turquoise">
                Admin
              </span>
            </Link>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="/index.html"
              className="hidden rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/80 transition hover:border-white/30 hover:text-white focus-ring sm:inline-block"
            >
              View site
            </a>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-lg border border-magenta/40 bg-magenta/10 px-3 py-1.5 text-sm font-medium text-magenta transition hover:bg-magenta/20 disabled:opacity-50 focus-ring"
            >
              {loggingOut ? "Logging out…" : "Log out"}
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 px-4 sm:px-6">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative -mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition focus-ring ${
                  active
                    ? "border-turquoise text-turquoise"
                    : "border-transparent text-white/60 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <footer className="border-t border-white/10 px-4 py-4 text-center text-xs text-white/40 sm:px-6">
        © 2026 CazHype · Casual Hype S.L. · Barcelona, Spain
      </footer>
    </>
  );
}

function BrandLogo() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-7 w-7 rounded-md grad-bg"
      style={{ boxShadow: "0 6px 18px -6px rgba(79,240,243,.6)" }}
    />
  );
}
