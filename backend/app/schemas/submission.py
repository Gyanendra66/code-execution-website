"""Submission request / response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.submission import SubmissionStatus


class SubmissionBase(BaseModel):
    model_config = ConfigDict(from_attributes=True, use_enum_values=True)

    id: uuid.UUID
    status: SubmissionStatus
    exit_code: int
    execution_time_ms: int = Field(..., ge=0)
    created_at: datetime


class SubmissionListItem(SubmissionBase):
    """Lightweight item for the history list — no source/output bodies."""

    source_preview: str = Field(..., description="First ~120 chars of the source.")


class SubmissionRead(SubmissionBase):
    """Full submission with source + captured output."""

    source_code: str
    stdout: str
    stderr: str
