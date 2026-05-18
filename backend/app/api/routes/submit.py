"""POST /api/submit — run code; persist iff successful; otherwise return 422."""

from __future__ import annotations

from typing import Annotated

import anyio
from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse

from app.api.deps import get_executor, get_submission_service
from app.models.submission import SubmissionStatus
from app.schemas.execution import ExecuteRequest, SubmitRejected
from app.schemas.submission import SubmissionRead
from app.services.executor import CodeExecutor
from app.services.submissions import SubmissionService

router = APIRouter()


@router.post(
    "/submit",
    response_model=SubmissionRead,
    status_code=status.HTTP_201_CREATED,
    responses={
        201: {"model": SubmissionRead, "description": "Code executed successfully and was saved."},
        422: {
            "model": SubmitRejected,
            "description": "Execution failed/timed out. Submission NOT persisted.",
        },
    },
    summary="Execute then persist (only if the run was successful).",
)
async def submit_code(
    payload: ExecuteRequest,
    executor: Annotated[CodeExecutor, Depends(get_executor)],
    service: Annotated[SubmissionService, Depends(get_submission_service)],
):
    result = await anyio.to_thread.run_sync(executor.run, payload.source_code)

    status_value = (
        result.status.value
        if isinstance(result.status, SubmissionStatus)
        else result.status
    )

    if status_value != SubmissionStatus.SUCCESS.value:
        rejected = SubmitRejected(
            message=(
                "Execution did not succeed; submission was not saved. "
                "Fix the error and try again."
            ),
            execution=result,
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=rejected.model_dump(mode="json"),
        )

    record = await service.create_from_execution(
        source_code=payload.source_code, execution=result
    )
    return SubmissionRead.model_validate(record)
