"""GET /api/submissions and /api/submissions/{id}."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_submission_service
from app.schemas.common import Page
from app.schemas.submission import SubmissionListItem, SubmissionRead
from app.services.submissions import SubmissionService

router = APIRouter()


@router.get(
    "/submissions",
    response_model=Page[SubmissionListItem],
    summary="List submissions, newest first.",
)
async def list_submissions(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    service: SubmissionService = Depends(get_submission_service),
) -> Page[SubmissionListItem]:
    records, total = await service.list(limit=limit, offset=offset)
    items = [
        SubmissionListItem.model_validate(
            {
                "id": r.id,
                "status": r.status,
                "exit_code": r.exit_code,
                "execution_time_ms": r.execution_time_ms,
                "created_at": r.created_at,
                "source_preview": SubmissionService.preview_of(r.source_code),
            }
        )
        for r in records
    ]
    return Page[SubmissionListItem](items=items, total=total, limit=limit, offset=offset)


@router.get(
    "/submissions/{submission_id}",
    response_model=SubmissionRead,
    summary="Fetch a single submission by id.",
)
async def get_submission(
    submission_id: uuid.UUID,
    service: SubmissionService = Depends(get_submission_service),
) -> SubmissionRead:
    record = await service.get(submission_id)
    return SubmissionRead.model_validate(record)
