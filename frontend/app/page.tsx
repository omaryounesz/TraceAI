import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-5 py-16">
      <p className="font-serif text-3xl tracking-tight text-ink">TraceAI</p>
      <p className="mt-3 max-w-xl text-muted">
        Paste a stack trace, drop in the file that blew up, and get a second pair of eyes. Nothing fancy — just
        something I built for coursework that turned out useful during late-night debugging.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/login"
          className="rounded-md border border-line bg-white px-4 py-2 text-sm font-medium text-ink shadow-card hover:border-slate/40"
        >
          Log in
        </Link>
        <Link
          href="/register"
          className="rounded-md bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust/90"
        >
          Make an account
        </Link>
      </div>
      <p className="mt-14 text-xs text-muted">
        With no OpenAI bill: run Ollama locally for real model output, or you get simple pattern matching on your
        traceback. GitHub browsing is nicer with a token, but public repos work until the rate limit kicks in.
      </p>
    </main>
  );
}
