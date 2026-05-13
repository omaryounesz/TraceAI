"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { GitHubItem } from "@/lib/types";

type Props = {
  owner: string;
  repo: string;
  onSelectFile: (path: string, content: string) => void;
};

export function GitHubFileBrowser({ owner, repo, onSelectFile }: Props) {
  const [path, setPath] = useState("");
  const [items, setItems] = useState<GitHubItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!owner.trim() || !repo.trim()) return;
    setErr(null);
    setLoading(true);
    try {
      const q = path ? `?path=${encodeURIComponent(path)}` : "";
      const res = await apiFetch<{ items: GitHubItem[] }>(
        `/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${q}`,
      );
      setItems(res.items);
    } catch (e) {
      setItems([]);
      setErr(e instanceof Error ? e.message : "Could not load repo");
    } finally {
      setLoading(false);
    }
  }, [owner, repo, path]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openFile(item: GitHubItem) {
    if (item.type !== "file") return;
    setLoadingFile(item.path);
    setErr(null);
    try {
      const res = await apiFetch<{ content: string }>(
        `/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/file?path=${encodeURIComponent(item.path)}`,
      );
      onSelectFile(item.path, res.content);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load file");
    } finally {
      setLoadingFile(null);
    }
  }

  const crumbs = path ? path.split("/") : [];

  return (
    <div className="rounded-lg border border-line bg-white">
      <div className="border-b border-line px-3 py-2 text-xs text-muted">
        <span className="text-ink">{owner}</span>/<span className="text-ink">{repo}</span>
        {path ? (
          <span>
            {" "}
            ·{" "}
            <button type="button" className="hover:underline" onClick={() => setPath("")}>
              root
            </button>
            {crumbs.map((c, i) => {
              const prefix = crumbs.slice(0, i + 1).join("/");
              return (
                <span key={prefix}>
                  {" / "}
                  <button type="button" className="hover:underline" onClick={() => setPath(prefix)}>
                    {c}
                  </button>
                </span>
              );
            })}
          </span>
        ) : null}
      </div>
      <div className="max-h-64 overflow-auto text-sm">
        {loading ? <p className="px-3 py-3 text-muted">Loading…</p> : null}
        {err ? <p className="px-3 py-3 text-rust">{err}</p> : null}
        {!loading && !err
          ? items.map((it) => (
              <button
                key={it.path}
                type="button"
                className="flex w-full items-center gap-2 border-b border-line/60 px-3 py-2 text-left hover:bg-paper"
                onClick={() => {
                  if (it.type === "dir") setPath(it.path);
                  else void openFile(it);
                }}
              >
                <span className="w-5 shrink-0 text-center text-muted">{it.type === "dir" ? "▢" : "≡"}</span>
                <span className="truncate">{it.name}</span>
                {loadingFile === it.path ? <span className="ml-auto text-xs text-muted">…</span> : null}
              </button>
            ))
          : null}
        {!loading && !err && items.length === 0 ? (
          <p className="px-3 py-3 text-muted">Enter owner and repo, then browse from the root.</p>
        ) : null}
      </div>
    </div>
  );
}
