import base64
from typing import Any

import httpx

from app.config import settings
from app.schemas import GitHubContentsResponse, GitHubTreeItem


def _headers() -> dict[str, str]:
    h = {"Accept": "application/vnd.github+json", "User-Agent": "TraceAI-Backend"}
    if settings.github_token:
        h["Authorization"] = f"Bearer {settings.github_token}"
    return h


async def list_repo_contents(owner: str, repo: str, path: str = "") -> GitHubContentsResponse:
    path = path.strip("/")
    url = f"https://api.github.com/repos/{owner}/{repo}/contents/{path}"
    async with httpx.AsyncClient(timeout=30.0) as client:
        r = await client.get(url, headers=_headers())
        if r.status_code == 404:
            raise ValueError("Repository or path not found (check owner/name and visibility).")
        if r.status_code == 403:
            raise ValueError("GitHub rate limit or forbidden. Add GITHUB_TOKEN or use a public repo.")
        r.raise_for_status()
        data: Any = r.json()

    items: list[GitHubTreeItem] = []
    if isinstance(data, list):
        for entry in data:
            t = entry.get("type", "file")
            items.append(
                GitHubTreeItem(
                    name=entry.get("name", ""),
                    path=entry.get("path", ""),
                    type="dir" if t == "dir" else "file",
                    sha=entry.get("sha"),
                )
        )
        items.sort(key=lambda x: (0 if x.type == "dir" else 1, x.name.lower()))
    else:
        items.append(
            GitHubTreeItem(
                name=data.get("name", ""),
                path=data.get("path", ""),
                type="file",
                sha=data.get("sha"),
            )
        )
    return GitHubContentsResponse(items=items)


async def fetch_file_raw(owner: str, repo: str, path: str, ref: str | None = None) -> str:
    path = path.strip("/")
    q = f"?ref={ref}" if ref else ""
    url = f"https://api.github.com/repos/{owner}/{repo}/contents/{path}{q}"
    async with httpx.AsyncClient(timeout=30.0) as client:
        r = await client.get(url, headers=_headers())
        if r.status_code != 200:
            raise ValueError("Could not load file from GitHub.")
        data = r.json()

    content = data.get("content", "")
    if data.get("encoding") == "base64" and content:
        return base64.b64decode(content.replace("\n", "")).decode("utf-8", errors="replace")
    return data.get("message", "") or ""
