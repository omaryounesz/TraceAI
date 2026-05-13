from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import DebugSession, User
from app.schemas import (
    AnalyzeResult,
    DebugSessionAnalyze,
    DebugSessionCreate,
    DebugSessionOut,
    DebugSessionUpdate,
)
from app.services.openai_service import analyze_bug

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.get("", response_model=list[DebugSessionOut])
def list_sessions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.execute(
        select(DebugSession).where(DebugSession.user_id == user.id).order_by(DebugSession.updated_at.desc())
    ).scalars().all()
    return rows


@router.get("/{session_id}", response_model=DebugSessionOut)
def get_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = db.get(DebugSession, session_id)
    if s is None or s.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    return s


@router.post("", response_model=DebugSessionOut, status_code=status.HTTP_201_CREATED)
def create_session(body: DebugSessionCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = DebugSession(
        user_id=user.id,
        title=body.title or "Untitled session",
        code_snippet=body.code_snippet,
        error_message=body.error_message,
        repo_owner=body.repo_owner,
        repo_name=body.repo_name,
        repo_file_path=body.repo_file_path,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return s


@router.patch("/{session_id}", response_model=DebugSessionOut)
def update_session(
    session_id: int,
    body: DebugSessionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    s = db.get(DebugSession, session_id)
    if s is None or s.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    if body.title is not None:
        s.title = body.title
    db.commit()
    db.refresh(s)
    return s


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    s = db.get(DebugSession, session_id)
    if s is None or s.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    db.delete(s)
    db.commit()
    return None


@router.post("/analyze", response_model=DebugSessionOut)
def analyze_and_save(
    body: DebugSessionAnalyze,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not (body.code_snippet or "").strip() and not (body.error_message or "").strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide code and/or an error message.",
        )
    hint = None
    if body.repo_owner and body.repo_name:
        hint = f"{body.repo_owner}/{body.repo_name}"
        if body.repo_file_path:
            hint += f" — {body.repo_file_path}"

    try:
        result: AnalyzeResult = analyze_bug(body.code_snippet or "", body.error_message or "", hint)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"AI error: {e!s}") from e

    steps_text = "\n".join(f"{i+1}. {st}" for i, st in enumerate(result.steps)) if result.steps else ""

    s = DebugSession(
        user_id=user.id,
        title=body.title or "Debug session",
        code_snippet=body.code_snippet or "",
        error_message=body.error_message or "",
        explanation=result.explanation,
        fixed_code=result.fixed_code,
        steps=steps_text,
        repo_owner=body.repo_owner,
        repo_name=body.repo_name,
        repo_file_path=body.repo_file_path,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return s
