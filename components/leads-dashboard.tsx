"use client";

import { useCallback, useEffect, useState } from "react";
import type { LeadRow } from "@/lib/db";

interface Props {
  initialLeads: LeadRow[];
  storage: "postgres" | "local";
}

function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeCsv(value: string): string {
  const s = value ?? "";
  if (/[",\n\r]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function buildCsv(rows: LeadRow[]): string {
  const header = [
    "id",
    "name",
    "email",
    "company",
    "website",
    "message",
    "source_url",
    "form_type",
    "ip_address",
    "user_agent",
    "created_at",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        r.name,
        r.email,
        r.company,
        r.website,
        r.message,
        r.source_url,
        r.form_type,
        r.ip_address,
        r.user_agent,
        r.created_at,
      ]
        .map((v) => escapeCsv(String(v ?? "")))
        .join(","),
    );
  }
  return lines.join("\r\n");
}

export function LeadsDashboard({ initialLeads, storage }: Props) {
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      params.set("sort", sort);
      const res = await fetch(`/api/admin/leads?${params.toString()}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; leads?: LeadRow[]; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to load leads");
        return;
      }
      setLeads(data.leads ?? []);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }, [search, sort]);

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchLeads();
  };

  const toggleSort = () => {
    setSort((s) => (s === "newest" ? "oldest" : "newest"));
  };

  // refetch when sort changes
  useEffect(() => {
    void fetchLeads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort]);

  async function confirmDelete() {
    if (confirmId === null) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/leads?id=${confirmId}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to delete lead");
        return;
      }
      setLeads((prev) => prev.filter((l) => l.id !== confirmId));
      setConfirmId(null);
    } catch {
      setError("Network error");
    } finally {
      setDeleting(false);
    }
  }

  function exportCsv() {
    const csv = buildCsv(leads);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cazhype-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const count = leads.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Leads</h1>
          <p className="mt-1 text-sm text-white/50">
            {count} {count === 1 ? "lead" : "leads"} ·{" "}
            <span className="font-mono text-[11px] uppercase tracking-wider text-turquoise/80">
              {storage} storage
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={fetchLeads}
            disabled={loading}
            className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 hover:text-white disabled:opacity-50 focus-ring"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button
            onClick={exportCsv}
            disabled={count === 0}
            className="rounded-lg grad-bg px-3.5 py-2 text-sm font-semibold text-white shadow transition hover:opacity-95 disabled:opacity-40 focus-ring"
          >
            Export CSV
          </button>
        </div>
      </div>

      <form onSubmit={onSearchSubmit} className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or company…"
            className="w-full rounded-lg border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder-white/30 transition focus:border-turquoise focus:outline-none focus:ring-2 focus:ring-turquoise/20"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white/80 transition hover:border-white/30 hover:text-white focus-ring"
        >
          Search
        </button>
        <button
          type="button"
          onClick={() => {
            setSearch("");
            setSort("newest");
            setTimeout(() => fetchLeads(), 0);
          }}
          className="rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white/60 transition hover:border-white/30 hover:text-white focus-ring"
        >
          Reset
        </button>
      </form>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-ink-2/95 backdrop-blur">
              <tr className="text-white/60">
                <th className="px-3 py-3 font-mono text-[11px] uppercase tracking-wider">Name</th>
                <th className="px-3 py-3 font-mono text-[11px] uppercase tracking-wider">Email</th>
                <th className="hidden px-3 py-3 font-mono text-[11px] uppercase tracking-wider md:table-cell">
                  Company
                </th>
                <th className="hidden px-3 py-3 font-mono text-[11px] uppercase tracking-wider lg:table-cell">
                  Website
                </th>
                <th className="hidden px-3 py-3 font-mono text-[11px] uppercase tracking-wider xl:table-cell">
                  Message
                </th>
                <th className="hidden px-3 py-3 font-mono text-[11px] uppercase tracking-wider lg:table-cell">
                  Source
                </th>
                <th className="px-3 py-3 font-mono text-[11px] uppercase tracking-wider">Type</th>
                <th className="px-3 py-3 font-mono text-[11px] uppercase tracking-wider">
                  <button
                    onClick={toggleSort}
                    className="inline-flex items-center gap-1 transition hover:text-turquoise focus-ring"
                    title="Toggle sort order"
                  >
                    Date
                    <span className="text-turquoise">{sort === "newest" ? "↓" : "↑"}</span>
                  </button>
                </th>
                <th className="px-3 py-3 font-mono text-[11px] uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody>
              {leads.length === 0 && !loading && (
                <tr>
                  <td colSpan={9} className="px-3 py-12 text-center text-white/40">
                    No leads yet. Submissions from the contact form and SPO report will appear here.
                  </td>
                </tr>
              )}
              {loading && leads.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-12 text-center text-white/40">
                    Loading…
                  </td>
                </tr>
              )}
              {leads.map((l) => (
                <tr
                  key={l.id}
                  className="border-t border-white/5 align-top transition hover:bg-white/[0.03]"
                >
                  <td className="px-3 py-3 font-medium text-white">{l.name || "—"}</td>
                  <td className="px-3 py-3">
                    {l.email ? (
                      <a
                        href={`mailto:${l.email}`}
                        className="text-turquoise/90 underline-offset-2 hover:underline"
                      >
                        {l.email}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="hidden px-3 py-3 text-white/80 md:table-cell">{l.company || "—"}</td>
                  <td className="hidden px-3 py-3 lg:table-cell">
                    {l.website ? (
                      <a
                        href={l.website.startsWith("http") ? l.website : `https://${l.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-300/90 underline-offset-2 hover:underline"
                      >
                        {l.website}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="hidden max-w-xs px-3 py-3 text-white/70 xl:table-cell">
                    <span className="line-clamp-3">{l.message || "—"}</span>
                  </td>
                  <td className="hidden max-w-[160px] px-3 py-3 text-white/50 lg:table-cell">
                    <span className="line-clamp-2 break-all">{l.source_url || "—"}</span>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                        l.form_type === "spo-report"
                          ? "border-magenta/40 bg-magenta/10 text-magenta"
                          : "border-turquoise/40 bg-turquoise/10 text-turquoise"
                      }`}
                    >
                      {l.form_type}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-white/60">
                    {formatDate(l.created_at)}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      onClick={() => setConfirmId(l.id)}
                      className="rounded-md border border-red-500/30 bg-red-500/5 px-2 py-1 text-xs font-medium text-red-300/90 transition hover:bg-red-500/15 focus-ring"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {confirmId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => !deleting && setConfirmId(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-ink-2 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-bold">Delete this lead?</h2>
            <p className="mt-2 text-sm text-white/60">
              This action cannot be undone. The lead will be permanently removed.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setConfirmId(null)}
                disabled={deleting}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:border-white/30 disabled:opacity-50 focus-ring"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="rounded-lg bg-red-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-50 focus-ring"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
