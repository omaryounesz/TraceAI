from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import get_current_user
from app.models import User
from app.schemas import GitHubContentsResponse
from app.services import github_service

router = APIRouter(prefix="/github", tags=["github"])


@router.get("/repos/{owner}/{repo}/contents", response_model=GitHubContentsResponse)
async def contents(
    owner: str,
    repo: str,
    path: str = Query("", description="Directory path inside repo"),
    _: User = Depends(get_current_user),
):
    try:
        return await github_service.list_repo_contents(owner, repo, path)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e


@router.get("/repos/{owner}/{repo}/file")
async def file_raw(
    owner: str,
    repo: str,
    path: str = Query(..., description="File path inside repo"),
    ref: str | None = Query(None),
    _: User = Depends(get_current_user),
):
    try:
        text = await github_service.fetch_file_raw(owner, repo, path, ref)
        return {"content": text}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
