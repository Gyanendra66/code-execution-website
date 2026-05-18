"""FastAPI dependency providers."""

from __future__ import annotations

from collections.abc import AsyncGenerator
from functools import lru_cache

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.services.executor import CodeExecutor, DockerExecutor
from app.services.submissions import SubmissionService


@lru_cache(maxsize=1)
def _executor_singleton() -> CodeExecutor:
    return DockerExecutor()


def get_executor() -> CodeExecutor:
    """Process-wide singleton — the docker client is reusable and cheap to keep."""
    return _executor_singleton()


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    async for session in get_db():
        yield session


def get_submission_service(
    db: AsyncSession = Depends(get_db_session),
) -> SubmissionService:
    return SubmissionService(db)
