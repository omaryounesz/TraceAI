"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { setToken } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(res.access_token);
      router.push("/dashboard");
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="log in">
      <div className="mx-auto max-w-md rounded-lg border border-line bg-white p-6 shadow-card">
        <h1 className="font-serif text-2xl text-ink">Welcome back</h1>
        <p className="mt-1 text-sm text-muted">Use the email you signed up with.</p>
        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <label className="block text-sm text-ink">
            Email
            <input
              className="mt-1 w-full rounded border border-line bg-paper px-3 py-2 outline-none ring-slate/30 focus:ring-2"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="block text-sm text-ink">
            Password
            <input
              className="mt-1 w-full rounded border border-line bg-paper px-3 py-2 outline-none ring-slate/30 focus:ring-2"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {err ? <p className="text-sm text-rust">{err}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-rust py-2 text-sm font-medium text-white hover:bg-rust/90 disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-muted">
          No account?{" "}
          <Link href="/register" className="text-slate underline">
            Register
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
