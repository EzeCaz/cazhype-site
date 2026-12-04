"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Login failed");
        setLoading(false);
        return;
      }
      router.replace("/admin/leads");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      {/* background glows */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(800px 500px at 50% -10%, rgba(54,119,235,.18), transparent 60%), radial-gradient(600px 500px at 20% 80%, rgba(255,1,248,.1), transparent 60%)",
        }}
      />
      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl grad-bg shadow-lg">
            <span className="font-display text-xl font-bold text-white">C</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">CazHype Admin</h1>
          <p className="mt-1 text-sm text-white/50">Sign in to manage leads and files</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-md sm:p-8"
        >
          <div className="mb-4">
            <label
              htmlFor="email"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-turquoise"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-white/30 transition focus:border-turquoise focus:outline-none focus:ring-2 focus:ring-turquoise/20"
              placeholder="eze@cazhype.com"
            />
          </div>
          <div className="mb-5">
            <label
              htmlFor="password"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-turquoise"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-white/30 transition focus:border-turquoise focus:outline-none focus:ring-2 focus:ring-turquoise/20"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg grad-bg px-4 py-2.5 font-display text-sm font-semibold text-white shadow-lg transition hover:opacity-95 disabled:opacity-60 focus-ring"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-white/30">
          © 2026 CazHype · Casual Hype S.L.
        </p>
      </div>
    </div>
  );
}
