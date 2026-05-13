"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { DebugSession } from "@/lib/types";

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const [session, setSession] = useState<DebugSession | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    if (!Number.isFinite(id)) return;
    apiFetch<DebugSession>(`/sessions/${id}`)
      .then(setSession)
      .catch((e) => setErr(e instanceof Error ? e.message : "Not found"));
  }, [id, router]);

  async function remove() {
    if (!confirm("Delete this trace?")) return;
    setDeleting(true);
    try {
      await apiFetch(`/sessions/${id}`, { method: "DELETE" });
      router.push("/dashboard");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  if (err) {
    return (
      <AppShell title="session">
        <p className="text-sm text-rust">{err}</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm text-slate underline">
          Back to list
        </Link>
      </AppShell>
    );
  }

  if (!session) {
    return (
      <AppShell title="session">
        <p className="text-sm text-muted">Loading…</p>
      </AppShell>
    );
  }

  const meta =
    session.repo_owner && session.repo_name
      ? `${session.repo_owner}/${session.repo_name}${session.repo_file_path ? ` · ${session.repo_file_path}` : ""}`
      : null;

  return (
    <AppShell title={session.title}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-ink">{session.title}</h1>
          {meta ? <p className="mt-1 text-xs text-muted">{meta}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/sessions/new"
            className="rounded-md border border-line bg-white px-3 py-1.5 text-sm text-ink shadow-card hover:border-slate/40"
          >
            Another trace
          </Link>
          <button
            type="button"
            onClick={remove}
            disabled={deleting}
            className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-rust disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      {session.error_message ? (
        <section className="mt-6 rounded-lg border border-line bg-white p-4 shadow-card">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Error input</h2>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[12px] leading-snug text-ink">
            {session.error_message}
          </pre>
        </section>
      ) : null}

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-line bg-white p-4 shadow-card">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Original code</h2>
          <pre className="mt-2 max-h-[480px] overflow-auto whitespace-pre-wrap font-mono text-[12px] leading-snug text-ink">
            {session.code_snippet || "—"}
          </pre>
        </section>
        <section className="rounded-lg border border-line bg-white p-4 shadow-card">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">What went wrong</h2>
          <p className="mt-2 text-sm text-ink">{session.explanation || "—"}</p>
          {session.steps ? (
            <>
              <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Steps</h3>
              <div className="mt-2 space-y-2 text-sm text-ink">
                {session.steps.split("\n").map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </>
          ) : null}
        </section>
        <section className="rounded-lg border border-line bg-white p-4 shadow-card">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Suggested fix</h2>
          <pre className="mt-2 max-h-[480px] overflow-auto whitespace-pre-wrap font-mono text-[12px] leading-snug text-ink">
            {session.fixed_code || "—"}
          </pre>
        </section>
      </div>
    </AppShell>
  );
}
