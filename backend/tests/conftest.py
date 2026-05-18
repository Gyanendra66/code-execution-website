"""Shared pytest fixtures — wires up an in-memory SQLite DB and a stub executor.

We override the real DockerExecutor so the API test suite does NOT need a
running Docker daemon. The real executor has its own unit-test module that
exercises it directly with a mocked docker client.
"""

from __future__ import annotations

import os
from collections.abc import AsyncIterator
from typing import Any

# Configure environment BEFORE importing the application so the Settings
# singleton picks up the test-only DATABASE_URL.
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("LOG_LEVEL", "WARNING")
os.environ.setdefault("RATE_LIMIT_PER_MINUTE", "10000")

import pytest  # noqa: E402
import pytest_asyncio  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine  # noqa: E402

from app.api.deps import get_db_session, get_executor  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.main import app  # noqa: E402
from app.models.submission import SubmissionStatus  # noqa: E402
from app.schemas.execution import ExecutionResult  # noqa: E402
from app.services.executor import CodeExecutor  # noqa: E402


# ── Stub executor ────────────────────────────────────────────────────────


class StubExecutor(CodeExecutor):
    """Deterministic in-process executor used in API tests."""

    def __init__(self) -> None:
        self.calls: list[str] = []
        self.behavior: Any = "success"  # overridable per test

    def healthcheck(self) -> dict[str, str]:
        return {"status": "ok", "image": "stub"}

    def run(self, source_code: str) -> ExecutionResult:
        self.calls.append(source_code)
        if callable(self.behavior):
            return self.behavior(source_code)
        if self.behavior == "success":
            return ExecutionResult(
                status=SubmissionStatus.SUCCESS,
                stdout="ok\n",
                stderr="",
                exit_code=0,
                execution_time_ms=12,
            )
        if self.behavior == "failed":
            return ExecutionResult(
                status=SubmissionStatus.FAILED,
                stdout="",
                stderr="boom\n",
                exit_code=1,
                execution_time_ms=20,
            )
        if self.behavior == "timeout":
            return ExecutionResult(
                status=SubmissionStatus.TIMEOUT,
                stdout="",
                stderr="[sandbox] execution exceeded 10s and was killed.",
                exit_code=-1,
                execution_time_ms=10_000,
            )
        raise AssertionError(f"unknown stub behavior: {self.behavior!r}")


@pytest.fixture
def stub_executor() -> StubExecutor:
    return StubExecutor()


# ── Database fixtures ────────────────────────────────────────────────────


@pytest_asyncio.fixture
async def db_engine():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def db_sessionmaker(db_engine):
    return async_sessionmaker(db_engine, expire_on_commit=False, autoflush=False)


# ── HTTP client ──────────────────────────────────────────────────────────


@pytest_asyncio.fixture
async def client(stub_executor: StubExecutor, db_sessionmaker) -> AsyncIterator[AsyncClient]:
    async def override_get_db():
        async with db_sessionmaker() as session:
            try:
                yield session
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db_session] = override_get_db
    app.dependency_overrides[get_executor] = lambda: stub_executor
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()
