"""Submission persistence + retrieval."""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.models.submission import Submission, SubmissionStatus
from app.schemas.execution import ExecutionResult


class SubmissionService:
    """Thin service layer wrapping CRUD against the submissions table."""

    PREVIEW_CHARS = 120

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create_from_execution(
        self, *, source_code: str, execution: ExecutionResult
    ) -> Submission:
        # Normalize potentially-string enum value back to the enum type.
        status = (
            execution.status
            if isinstance(execution.status, SubmissionStatus)
            else SubmissionStatus(execution.status)
        )
        record = Submission(
            source_code=source_code,
            stdout=execution.stdout,
            stderr=execution.stderr,
            status=status,
            exit_code=execution.exit_code,
            execution_time_ms=execution.execution_time_ms,
        )
        self.db.add(record)
        await self.db.commit()
        await self.db.refresh(record)
        return record

    async def get(self, submission_id: uuid.UUID) -> Submission:
        result = await self.db.execute(
            select(Submission).where(Submission.id == submission_id)
        )
        record = result.scalar_one_or_none()
        if record is None:
            raise NotFoundError(f"Submission {submission_id} not found.")
        return record

    async def list(self, *, limit: int, offset: int) -> tuple[list[Submission], int]:
        total = await self.db.scalar(select(func.count(Submission.id))) or 0
        result = await self.db.execute(
            select(Submission)
            .order_by(Submission.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all()), int(total)

    @classmethod
    def preview_of(cls, source_code: str) -> str:
        flat = source_code.replace("\n", " ").strip()
        if len(flat) <= cls.PREVIEW_CHARS:
            return flat
        return flat[: cls.PREVIEW_CHARS - 1] + "…"
