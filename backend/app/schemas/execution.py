"""Execution request / result schemas."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from app.core.config import get_settings
from app.models.submission import SubmissionStatus


class ExecuteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_code: str = Field(
        ...,
        min_length=1,
        max_length=get_settings().max_code_bytes,
        description="Python source to execute. UTF-8, ≤ MAX_CODE_BYTES.",
    )


class ExecutionResult(BaseModel):
    """The structured result of a single sandboxed run."""

    model_config = ConfigDict(use_enum_values=True)

    status: SubmissionStatus
    stdout: str
    stderr: str
    exit_code: int
    execution_time_ms: int = Field(..., ge=0)
    stdout_truncated: bool = False
    stderr_truncated: bool = False


class SubmitRejected(BaseModel):
    """422 payload returned when /api/submit refuses to persist a failed run."""

    message: str
    execution: ExecutionResult
