"""Health / readiness endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db_session, get_executor
from app.services.executor import CodeExecutor

router = APIRouter()


@router.get("/health", summary="Liveness + readiness probe")
async def health(
    db: AsyncSession = Depends(get_db_session),
    executor: CodeExecutor = Depends(get_executor),
) -> dict:
    db_status: dict[str, str] = {"status": "ok"}
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - infra failure
        db_status = {"status": "down", "reason": str(exc)}

    executor_status = executor.healthcheck()
    overall = (
        "ok"
        if db_status["status"] == "ok" and executor_status.get("status") == "ok"
        else "degraded"
    )

    return {
        "status": overall,
        "db": db_status,
        "executor": executor_status,
    }
