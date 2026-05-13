from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)


class UserOut(BaseModel):
    id: int
    email: EmailStr
    created_at: datetime

    model_config = {"from_attributes": True}


class DebugSessionCreate(BaseModel):
    title: str | None = None
    code_snippet: str = ""
    error_message: str = ""
    repo_owner: str | None = None
    repo_name: str | None = None
    repo_file_path: str | None = None


class DebugSessionAnalyze(BaseModel):
    code_snippet: str = ""
    error_message: str = ""
    repo_owner: str | None = None
    repo_name: str | None = None
    repo_file_path: str | None = None
    title: str | None = None


class DebugSessionUpdate(BaseModel):
    title: str | None = None


class DebugSessionOut(BaseModel):
    id: int
    user_id: int
    title: str
    code_snippet: str
    error_message: str
    explanation: str
    fixed_code: str
    steps: str
    repo_owner: str | None
    repo_name: str | None
    repo_file_path: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AnalyzeResult(BaseModel):
    explanation: str
    fixed_code: str
    steps: list[str]


class GitHubTreeItem(BaseModel):
    name: str
    path: str
    type: str  # file | dir
    sha: str | None = None


class GitHubContentsResponse(BaseModel):
    items: list[GitHubTreeItem]
