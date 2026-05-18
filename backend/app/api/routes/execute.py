"""POST /api/execute — run code in the sandbox, return result, do not persist."""

from __future__ import annotations

from typing import Annotated

import anyio
from fastapi import APIRouter, Depends

from app.api.deps import get_executor
from app.schemas.execution import ExecuteRequest, ExecutionResult
from app.services.executor import CodeExecutor

router = APIRouter()


@router.post(
    "/execute",
    response_model=ExecutionResult,
    summary="Execute Python source in a sandboxed container.",
)
async def execute_code(
    payload: ExecuteRequest,
    executor: Annotated[CodeExecutor, Depends(get_executor)],
) -> ExecutionResult:
    return await anyio.to_thread.run_sync(executor.run, payload.source_code)
