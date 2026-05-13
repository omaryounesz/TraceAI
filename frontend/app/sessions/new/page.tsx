"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { GitHubFileBrowser } from "@/components/GitHubFileBrowser";
import { apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { DebugSession } from "@/lib/types";

export default function NewSessionPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [owner, setOwner] = useState("");
  const [repo, setRepo] = useState("");
  const [pickedPath, setPickedPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) router.replace("/login");
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormErr(null);
    setBusy(true);
    try {
      const session = await apiFetch<DebugSession>("/sessions/analyze", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim() || undefined,
          code_snippet: code,
          error_message: errorMsg,
          repo_owner: owner.trim() || null,
          repo_name: repo.trim() || null,
          repo_file_path: pickedPath,
        }),
      });
      router.push(`/sessions/${session.id}`);
    } catch (ex) {
      setFormErr(ex instanceof Error ? ex.message : "Analyze failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell title="new trace">
      <h1 className="font-serif text-3xl text-ink">New trace</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Drop in the snippet that misbehaves and the traceback if you have it. Repo browsing is optional — it just
        saves you from copy-pasting huge files by hand.
      </p>
      <p className="mt-2 max-w-2xl text-xs text-muted">
        If the backend is using Ollama on your PC, the first answer can take one to several minutes on a CPU — that
        is normal. Smaller pasted snippets finish faster; huge files slow everything down.
      </p>

      <form className="mt-8 grid gap-8 lg:grid-cols-2" onSubmit={onSubmit}>
        <div className="space-y-4">
          <label className="block text-sm text-ink">
            Title (optional)
            <input
              className="mt-1 w-full rounded border border-line bg-white px-3 py-2 outline-none ring-slate/30 focus:ring-2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. weird KeyError in parser"
            />
          </label>
          <label className="block text-sm text-ink">
            Error / logs
            <textarea
              className="mt-1 min-h-[140px] w-full rounded border border-line bg-white px-3 py-2 font-mono text-[13px] outline-none ring-slate/30 focus:ring-2"
              value={errorMsg}
              onChange={(e) => setErrorMsg(e.target.value)}
              placeholder="Paste the traceback or compiler output here."
            />
          </label>
          <label className="block text-sm text-ink">
            Code
            <textarea
              className="mt-1 min-h-[220px] w-full rounded border border-line bg-white px-3 py-2 font-mono text-[13px] outline-none ring-slate/30 focus:ring-2"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="The function or file chunk that matters."
            />
          </label>
          {formErr ? <p className="text-sm text-rust">{formErr}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust/90 disabled:opacity-60"
          >
            {busy ? "Running (local model can be slow)…" : "Run analysis"}
          </button>
          {busy ? (
            <p className="text-xs text-muted">Do not refresh — wait for the redirect when the run finishes.</p>
          ) : null}
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-ink">GitHub (optional)</p>
          <p className="text-xs text-muted">
            Public repos work without a token until GitHub throttles you. For class projects,{" "}
            <code className="rounded bg-paper px-1 py-0.5">omaryounesz/TraceAI</code> is a fine test.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm text-ink">
              Owner
              <input
                className="mt-1 w-full rounded border border-line bg-white px-2 py-1.5 text-sm outline-none ring-slate/30 focus:ring-2"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="github user"
              />
            </label>
            <label className="text-sm text-ink">
              Repo
              <input
                className="mt-1 w-full rounded border border-line bg-white px-2 py-1.5 text-sm outline-none ring-slate/30 focus:ring-2"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="repo name"
              />
            </label>
          </div>
          <GitHubFileBrowser
            owner={owner}
            repo={repo}
            onSelectFile={(p, content) => {
              setPickedPath(p);
              setCode(content);
            }}
          />
          {pickedPath ? <p className="text-xs text-muted">Loaded: {pickedPath}</p> : null}
        </div>
      </form>
    </AppShell>
  );
}
