# TraceAI

TraceAI is a small full-stack app for walking through bugs: you paste code (and optionally a traceback), optionally pull a file from a public GitHub repo, and the backend returns an explanation plus suggested next steps. With `OPENAI_API_KEY` set, it uses OpenAI. With no key, it tries **free local [Ollama](https://ollama.com)** if the Ollama app is running; otherwise it falls back to **offline heuristics** (pattern matching only). Sessions are saved per user so you can reopen them later.

This repo is meant to read like a **student portfolio project** that happens to be wired up properly — not a landing page from a template factory.

**Stack**

- **Frontend:** Next.js 14 (App Router), React, TypeScript, Tailwind  
- **Backend:** FastAPI, SQLAlchemy, JWT auth  
- **Database:** PostgreSQL  
- **AI:** OpenAI when `OPENAI_API_KEY` is set; else local **Ollama** (OpenAI-compatible API, $0) if reachable; else offline heuristics
- **GitHub:** REST API for browsing repo contents and fetching file text  

Optional Docker Compose ships **PostgreSQL** and an **optional Redis** profile (no Celery worker is included yet; Redis is there if you want to extend the project).

---

## Prerequisites

- **Node.js 20+** (LTS is fine) and **npm**
- **Python 3.11+**
- **PostgreSQL 16+** (or use Docker Compose below), or point `DATABASE_URL` at SQLite for a quick local file DB (see `backend/.env.example`)
- **Ollama** (optional, $0) — for local LLM analysis when you do not use OpenAI; see the **Free local LLM (Ollama)** subsection under backend environment variables below
- An **OpenAI API key** (optional — Ollama or offline mode covers the no-bill case)
- A **GitHub personal access token** (optional but strongly recommended for smoother browsing and higher rate limits)

---

## 1. Clone the repository

```bash
git clone https://github.com/omaryounesz/TraceAI.git
cd TraceAI
```

---

## 2. Database setup

### Option A — Docker (easiest)

From the repo root:

```bash
docker compose up -d db
```

This starts PostgreSQL on `localhost:5432` with:

| Variable | Value   |
|----------|---------|
| User     | `traceai` |
| Password | `traceai` |
| Database | `traceai` |

The backend default `DATABASE_URL` matches this.

### Option B — Local PostgreSQL

Create a database and user, then set `DATABASE_URL` in `backend/.env` (see environment variables).

---

## 3. Backend setup

```bash
cd backend
python -m venv .venv
```

**Windows (PowerShell)**

```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux**

```bash
source .venv/bin/activate
pip install -r requirements.txt
```

Copy the example env file and edit values:

```bash
cp .env.example .env
```

### Backend environment variables

| Name | Required | Description |
|------|----------|-------------|
| `DATABASE_URL` | Yes | SQLAlchemy URL, e.g. `postgresql://traceai:traceai@localhost:5432/traceai` |
| `SECRET_KEY` | Yes (prod) | Long random string used to sign JWTs. Generate e.g. `openssl rand -hex 32` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Default in code: 7 days |
| `OPENAI_API_KEY` | No | If set, uses OpenAI (`gpt-4o-mini`). If unset, tries Ollama (below), then offline heuristics |
| `OLLAMA_AUTO` | No | Default `true`: when no OpenAI key, probe local Ollama before offline mode. Set `false` to skip Ollama |
| `OLLAMA_HOST` | No | Default `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | No | Default `llama3.2` — must be a model you have pulled (`ollama list`) |
| `OLLAMA_MAX_TOKENS` | No | Default `1400` — lower for faster (shorter) local answers |
| `OLLAMA_CODE_CHARS` / `OLLAMA_ERROR_CHARS` | No | Trim huge pastes before sending to Ollama (defaults `32000` / `8000`) |
| `OLLAMA_TIMEOUT_SECONDS` | No | Default `240` — max wait for one Ollama completion |
| `GITHUB_TOKEN` | No | Classic fine-grained PAT with `Contents: Read` for private repos; optional for public repos |
| `CORS_ORIGINS` | No | Comma-separated origins, default `http://localhost:3000` |

### Free local LLM (Ollama) — $0

**Windows (easiest):** from the repo root, run the bundled script once (downloads Ollama + pulls `llama3.2`; needs time and disk space):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-ollama.ps1
```

If `winget` / the full installer already put `ollama` on your PATH, the script reuses it and only ensures the server is up and the model is pulled.

If `OPENAI_API_KEY` is empty, TraceAI checks whether **Ollama** is running on `OLLAMA_HOST` (default `http://127.0.0.1:11434`). If yes, it calls your local model via the OpenAI-compatible API — no token billing.

1. Install Ollama from [ollama.com](https://ollama.com).  
2. Pull a model (must match `OLLAMA_MODEL`, default `llama3.2`):  
   `ollama pull llama3.2`  
3. Keep the Ollama app running and restart the TraceAI API if needed.

To force **offline heuristics only** (no Ollama probe), set `OLLAMA_AUTO=false`.

Start the API:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

On first boot, SQLAlchemy creates tables automatically (`create_all`).

**Quick API check:** open `http://localhost:8000/docs` (Swagger) or `http://localhost:8000/health`.

---

## 4. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env.local
```

Edit `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

If the frontend runs on another host/port, keep `CORS_ORIGINS` on the backend in sync.

Start the dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

---

## 5. GitHub API setup

1. In GitHub: **Settings → Developer settings → Personal access tokens**.  
2. Create a **fine-grained** or **classic** token.  
   - For **public repos only**, you can skip the token; unauthenticated requests are limited (roughly **60 requests/hour per IP**).  
   - For **private repos** or heavier browsing, set `GITHUB_TOKEN` on the backend.  
3. Paste the token into `backend/.env` as `GITHUB_TOKEN=...` and restart `uvicorn`.

In the UI, enter **owner** and **repo** (e.g. `omaryounesz` / `TraceAI`), browse folders, click a file to load it into the code box, then run analysis.

---

## 6. How the app flows

1. **Register / log in** — JWT stored in `localStorage` (`traceai_token`).  
2. **Dashboard** — lists saved debug sessions for your account.  
3. **New trace** — paste error + code and/or load a file from GitHub; **Run analysis** creates a `DebugSession` (OpenAI if configured, else Ollama if running, else offline hints).  
4. **Session page** — three columns: **original code**, **explanation + numbered steps**, **suggested fixed code**.

---

## 7. Optional: Redis profile

Redis is **not required** for the current codebase. To start it (for future Celery experiments):

```bash
docker compose --profile optional up -d redis
```

---

## 8. Production notes (short)

- Set a strong `SECRET_KEY`, restrict `CORS_ORIGINS`, and serve the API over HTTPS.  
- Prefer **httpOnly cookies** for JWTs instead of `localStorage` if you harden this beyond a portfolio demo.  
- Use **Alembic** migrations instead of `create_all` once you have real data.  
- Rotate `OPENAI_API_KEY` and `GITHUB_TOKEN` if leaked.

---

## Troubleshooting

| Problem | What to try |
|---------|-------------|
| `connection refused` to Postgres | Ensure Docker `db` is up or local Postgres is listening on the host/port in `DATABASE_URL`. |
| Ollama analysis feels very slow | Local inference is CPU/GPU bound. Paste less code, lower `OLLAMA_MAX_TOKENS` in `backend/.env`, or try a smaller model (e.g. `ollama pull llama3.2:1b` and set `OLLAMA_MODEL=llama3.2:1b`). |
| `OPENAI_API_KEY is not configured` | Legacy message — if you still see it, pull latest code. With no key, TraceAI uses Ollama when available, otherwise offline mode. |
| `GitHub rate limit or forbidden` | Add `GITHUB_TOKEN`, wait for the hourly window, or reduce browsing. |
| `Repository or path not found` | Check **owner/repo** spelling, repo visibility, and path (case-sensitive). |
| CORS errors in the browser | Add your frontend origin to `CORS_ORIGINS` on the backend (comma-separated). |
| `bcrypt` / `passlib` warnings | Usually safe to ignore for local dev; pin versions as in `requirements.txt`. |
| Large GitHub files fail | GitHub content API only returns files up to a size limit; paste huge files manually instead. |
| Frontend `401` on every request | Log in again; token may be expired (see `ACCESS_TOKEN_EXPIRE_MINUTES`). |

---

## License

MIT (or replace with your course policy — update this line if your school requires a specific license.)
