"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import type { DebugSession } from "@/lib/types";
import { useRouter } from "next/navigation";

function fmt(d: string) {
  try {
    return new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return d;
  }
}

export default function DashboardPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<DebugSession[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    apiFetch<DebugSession[]>("/sessions")
      .then(setSessions)
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load"));
  }, [router]);

  function logout() {
    clearToken();
    router.push("/");
  }

  return (
    <AppShell title="sessions">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink">Your traces</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Each row is one run: what you pasted, what the model guessed, and the suggested patch. Nothing is shared
            between accounts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/sessions/new"
            className="rounded-md bg-rust px-3 py-2 text-sm font-medium text-white hover:bg-rust/90"
          >
            New trace
          </Link>
          <button
            type="button"
            onClick={logout}
            className="rounded-md border border-line bg-white px-3 py-2 text-sm text-muted hover:text-ink"
          >
            Log out
          </button>
        </div>
      </div>

      {err ? <p className="mt-6 text-sm text-rust">{err}</p> : null}
      {!sessions ? (
        <p className="mt-8 text-sm text-muted">Loading…</p>
      ) : sessions.length === 0 ? (
        <div className="mt-10 rounded-lg border border-dashed border-line bg-white/60 p-8 text-center text-sm text-muted">
          Nothing here yet.{" "}
          <Link href="/sessions/new" className="text-slate underline">
            Start a trace
          </Link>
          .
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-line rounded-lg border border-line bg-white shadow-card">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/sessions/${s.id}`} className="block px-4 py-4 hover:bg-paper/80">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-ink">{s.title}</span>
                  <span className="text-xs text-muted">{fmt(s.updated_at)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">
                  {s.error_message ? s.error_message.slice(0, 160) : s.code_snippet.slice(0, 160)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
