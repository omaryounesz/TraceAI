import json
import re

import httpx
from openai import OpenAI

from app.config import settings
from app.schemas import AnalyzeResult


def analyze_bug(code: str, error_message: str, repo_hint: str | None = None) -> AnalyzeResult:
    key = (settings.openai_api_key or "").strip()
    if key:
        return _chat_analyze(
            api_key=key,
            base_url=None,
            model="gpt-4o-mini",
            code=code,
            error_message=error_message,
            repo_hint=repo_hint,
            max_tokens=4096,
            code_limit=120_000,
            error_limit=20_000,
            timeout=120.0,
            terse_output=False,
        )

    if settings.ollama_auto:
        ollama_result = _try_ollama_analyze(code, error_message, repo_hint)
        if ollama_result is not None:
            return ollama_result

    return _offline_analyze(code, error_message, repo_hint)


def _ollama_reachable() -> bool:
    host = settings.ollama_host.rstrip("/")
    try:
        r = httpx.get(f"{host}/api/tags", timeout=1.5)
        return r.status_code == 200
    except Exception:
        return False


def _try_ollama_analyze(code: str, error_message: str, repo_hint: str | None) -> AnalyzeResult | None:
    if not _ollama_reachable():
        return None
    host = settings.ollama_host.rstrip("/")
    model = (settings.ollama_model or "llama3.2").strip()
    try:
        return _chat_analyze(
            api_key="ollama",
            base_url=f"{host}/v1",
            model=model,
            code=code,
            error_message=error_message,
            repo_hint=repo_hint,
            max_tokens=max(256, settings.ollama_max_tokens),
            code_limit=max(4000, settings.ollama_code_chars),
            error_limit=max(2000, settings.ollama_error_chars),
            timeout=max(60.0, settings.ollama_timeout_seconds),
            terse_output=True,
        )
    except Exception as e:
        return AnalyzeResult(
            explanation=(
                "Ollama is running on your machine, but the model request failed. "
                f"Details: {e!s}"
            ),
            fixed_code="",
            steps=[
                f"Pull the model if you have not yet: `ollama pull {model}`",
                "Confirm the name matches `ollama list` or change `OLLAMA_MODEL` in backend/.env.",
                "Or set `OPENAI_API_KEY` to use OpenAI instead.",
            ],
        )


def _chat_analyze(
    *,
    api_key: str,
    base_url: str | None,
    model: str,
    code: str,
    error_message: str,
    repo_hint: str | None,
    timeout: float = 120.0,
    max_tokens: int = 4096,
    code_limit: int = 120_000,
    error_limit: int = 20_000,
    terse_output: bool = False,
) -> AnalyzeResult:
    extra = f"\nRepository context: {repo_hint}" if repo_hint else ""
    system = (
        "You are a careful senior engineer helping debug code. "
        "Be concise and accurate. Do not invent stack traces or errors not shown. "
        "Return ONLY valid JSON with keys: explanation (string), fixed_code (string), "
        "steps (array of short strings, each one clear step for the developer)."
    )
    if terse_output:
        system += (
            " Keep answers short: explanation under ~250 words, 3-6 steps, "
            "fixed_code only the minimal patch (not a full file rewrite unless necessary)."
        )
    user = (
        f"Code:\n```\n{code[:code_limit]}\n```\n\n"
        f"Error / logs:\n```\n{error_message[:error_limit]}\n```{extra}"
    )
    kwargs: dict = {
        "api_key": api_key,
        "timeout": timeout,
    }
    if base_url:
        kwargs["base_url"] = base_url
    client = OpenAI(**kwargs)
    resp = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=0.2,
        max_tokens=max_tokens,
    )
    raw = (resp.choices[0].message.content or "").strip()
    return _parse_analyze_json(raw)


def _offline_analyze(code: str, error_message: str, repo_hint: str | None) -> AnalyzeResult:
    err = (error_message or "").strip()
    code_s = (code or "").strip()
    hints = _error_pattern_hints(err)
    repo_line = f" Repo context: {repo_hint}." if repo_hint else ""

    intro = (
        "TraceAI is in offline mode: no `OPENAI_API_KEY`, and Ollama was not reachable on this machine. "
        "Nothing was sent to a cloud model - the notes below are generic pattern matching on what you pasted, "
        "not a guaranteed fix."
    )
    if not err and not code_s:
        return AnalyzeResult(
            explanation=intro + " Paste at least a traceback or some code to get offline hints.",
            fixed_code="",
            steps=[
                "Add code and/or an error message, then run analysis again.",
                "Free local option: install Ollama from https://ollama.com , run `ollama pull llama3.2`, start the app, then retry (no API bill).",
                "Or set `OPENAI_API_KEY` in `backend/.env` for OpenAI.",
            ],
        )
    if not err:
        return AnalyzeResult(
            explanation=intro + " You only pasted code with no error text, so there is little to triage automatically.",
            fixed_code=_offline_fixed_stub(code_s, "No error text - offline mode cannot infer a patch."),
            steps=[
                "Re-run with the full traceback or compiler output in the error field.",
                "Reproduce the failure locally and copy the first frame that points at your code.",
                "Free local option: install Ollama, `ollama pull llama3.2`, keep it running, retry.",
                "Or set `OPENAI_API_KEY` for OpenAI-generated patches.",
            ],
        )

    hint_block = "\n\n".join(hints) if hints else (
        "No common exception name matched the first lines of the log. Skim the bottom of the traceback - "
        "the last frame is usually where the bug surfaces; the cause is often a few frames above."
    )

    explanation = f"{intro}{repo_line}\n\nOffline triage (heuristic):\n\n{hint_block}"

    steps = [
        "Confirm you can reproduce the error with the same inputs shown in the log.",
        "Jump to the file/line from the innermost stack frame you recognize as your code.",
        "If the hint above matches your situation, try the smallest possible change and re-run tests.",
        "When you are ready for model-generated fixes: run Ollama locally (free) or set `OPENAI_API_KEY`.",
    ]
    if hints:
        steps.insert(
            2,
            "Compare the heuristic hint to your snippet - discard it if the language/runtime does not match.",
        )

    fixed_note = (
        "Offline mode does not rewrite your file. "
        "Below is your original snippet with a banner comment; replace it with a real patch once you know the fix."
    )
    return AnalyzeResult(
        explanation=explanation,
        fixed_code=_offline_fixed_stub(code_s, fixed_note),
        steps=steps,
    )


def _offline_fixed_stub(code_s: str, note: str) -> str:
    banner = (
        f"# --- TraceAI offline mode ---\n"
        f"# {note}\n"
        f"# ------------------------------\n\n"
    )
    if not code_s:
        return banner.rstrip() + "\n# (no code was pasted)\n"
    if code_s.lstrip().startswith("#"):
        return banner + code_s
    return banner + code_s


def _error_pattern_hints(err: str) -> list[str]:
    """Return short paragraphs keyed on common exception tokens (language-agnostic-ish)."""
    first = "\n".join(err.splitlines()[:40]).lower()
    out: list[str] = []

    def add(title: str, body: str) -> None:
        out.append(f"{title}\n{body}")

    if "nameerror" in first or "referenceerror" in first:
        add(
            "Undefined name / variable",
            "Usually a typo, missing import, or using a variable before assignment. "
            "Search for the exact symbol from the error; check imports and spelling.",
        )
    if "attributeerror" in first:
        add(
            "Missing attribute",
            "The object you have does not expose that method/field. "
            "Print/log `type(...)` at that line; you may be holding `None`, a wrong subtype, or an outdated API shape.",
        )
    if "keyerror" in first:
        add(
            "Missing dict key",
            "The key is absent. Prefer `.get(key, default)` or validate keys before access; "
            "check upstream data shape and casing.",
        )
    if "typeerror" in first:
        add(
            "Wrong types or call signature",
            "A function got an unexpected type or arity. Compare the callee signature with your call site; "
            "watch for `None` where a string/list was expected.",
        )
    if "syntaxerror" in first or "indentationerror" in first or "taberror" in first:
        add(
            "Syntax / indentation",
            "The parser failed before runtime logic. Open the flagged line/column, fix brackets/quotes/indent, "
            "and ensure the file was saved with the expected indentation style.",
        )
    if "importerror" in first or "modulenotfounderror" in first:
        add(
            "Import / module path",
            "Python cannot resolve the module. Check venv activation, `PYTHONPATH`, package install, "
            "and relative vs absolute imports.",
        )
    if "filenotfounderror" in first or "errno 2" in first:
        add(
            "Missing file path",
            "The path does not exist from the process cwd. Log the resolved path; prefer `pathlib` "
            "and avoid hard-coded assumptions about working directory.",
        )
    if "zerodivisionerror" in first or "division by zero" in first:
        add(
            "Division by zero",
            "Guard the divisor (check for zero/empty aggregates) before dividing.",
        )
    if "assertionerror" in first or " assertion " in first:
        add(
            "Assertion failed",
            "An invariant broke. Decide whether the test is wrong or the code violated a contract; "
            "improve the assertion message so the next failure is obvious.",
        )
    if "connection refused" in first or "econnrefused" in first:
        add(
            "Connection refused",
            "Nothing is listening on that host/port, or a firewall blocked it. Verify the server is up "
            "and the URL/port matches your config.",
        )
    if "timeout" in first or "timed out" in first:
        add(
            "Timeout",
            "Downstream dependency is slow or unreachable. Add retries/backoff where appropriate, "
            "and log latency to see whether it is DNS, TLS, or application-level.",
        )
    if "permission denied" in first or "eacces" in first or "403" in first:
        add(
            "Permission denied",
            "Filesystem or HTTP layer denied access. Check credentials, chmod/chown on paths, "
            "and API tokens/scopes.",
        )
    if "out of memory" in first or "cannot allocate" in first:
        add(
            "Memory pressure",
            "Reduce batch sizes, stream large inputs, or profile allocations; confirm you are not "
            "accidentally materializing huge lists.",
        )

    # Deduplicate while preserving order
    seen: set[str] = set()
    uniq: list[str] = []
    for p in out:
        if p in seen:
            continue
        seen.add(p)
        uniq.append(p)
    return uniq


def _parse_analyze_json(raw: str) -> AnalyzeResult:
    raw = raw.strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
    try:
        data = json.loads(raw)
        return AnalyzeResult(
            explanation=str(data.get("explanation", "")),
            fixed_code=str(data.get("fixed_code", "")),
            steps=[str(s) for s in data.get("steps", []) if str(s).strip()],
        )
    except json.JSONDecodeError:
        return AnalyzeResult(
            explanation=raw,
            fixed_code="",
            steps=["Model returned non-JSON; see explanation above."],
        )
