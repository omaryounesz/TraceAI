import Link from "next/link";

export function AppShell({
  children,
  title,
}: {
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-baseline gap-3">
            <Link href="/dashboard" className="font-serif text-xl text-ink">
              TraceAI
            </Link>
            {title ? <span className="hidden text-sm text-muted sm:inline">/ {title}</span> : null}
          </div>
          <nav className="flex items-center gap-3 text-sm">
            <Link href="/sessions/new" className="text-slate hover:underline">
              New trace
            </Link>
            <Link href="/dashboard" className="text-muted hover:text-ink">
              Sessions
            </Link>
            <Link href="/" className="text-muted hover:text-ink">
              About
            </Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8">{children}</div>
    </div>
  );
}
