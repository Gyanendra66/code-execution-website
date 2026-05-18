"""API tests — GET /api/submissions and /api/submissions/{id}."""

from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_empty_history(client) -> None:
    res = await client.get("/api/submissions")
    assert res.status_code == 200
    page = res.json()
    assert page == {"items": [], "total": 0, "limit": 20, "offset": 0}


@pytest.mark.asyncio
async def test_list_paginates_newest_first(client) -> None:
    await client.post("/api/submit", json={"source_code": "print(1)"})
    await client.post("/api/submit", json={"source_code": "print(2)"})
    await client.post("/api/submit", json={"source_code": "print(3)"})

    res = await client.get("/api/submissions?limit=2&offset=0")
    page = res.json()
    assert page["total"] == 3
    assert page["limit"] == 2
    assert len(page["items"]) == 2
    # Source preview should reflect what was submitted (newest first).
    assert "print(3)" in page["items"][0]["source_preview"]
    assert "print(2)" in page["items"][1]["source_preview"]


@pytest.mark.asyncio
async def test_get_submission_by_id(client) -> None:
    submit = await client.post("/api/submit", json={"source_code": "print('hi')"})
    sid = submit.json()["id"]

    res = await client.get(f"/api/submissions/{sid}")
    assert res.status_code == 200
    body = res.json()
    assert body["id"] == sid
    assert body["source_code"] == "print('hi')"
    assert body["stdout"] == "ok\n"


@pytest.mark.asyncio
async def test_get_submission_404(client) -> None:
    res = await client.get("/api/submissions/00000000-0000-0000-0000-000000000000")
    assert res.status_code == 404
    body = res.json()
    assert body["error"]["code"] == "not_found"


@pytest.mark.asyncio
async def test_list_rejects_bad_pagination(client) -> None:
    res = await client.get("/api/submissions?limit=0")
    assert res.status_code == 422
    res = await client.get("/api/submissions?limit=101")
    assert res.status_code == 422
