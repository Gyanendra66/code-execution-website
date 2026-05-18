"""API tests — POST /api/submit. The persistence contract is the interesting one:

  * Success → 201 + saved row.
  * Anything else → 422 with the ExecutionResult embedded, NOT persisted.
"""

from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_submit_persists_on_success(client) -> None:
    res = await client.post("/api/submit", json={"source_code": "print('ok')"})
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["status"] == "success"
    assert body["source_code"] == "print('ok')"
    assert "id" in body and len(body["id"]) >= 32

    # And it shows up in the list.
    listed = await client.get("/api/submissions")
    assert listed.status_code == 200
    page = listed.json()
    assert page["total"] == 1
    assert page["items"][0]["id"] == body["id"]


@pytest.mark.asyncio
async def test_submit_does_not_persist_on_failure(client, stub_executor) -> None:
    stub_executor.behavior = "failed"
    res = await client.post("/api/submit", json={"source_code": "raise"})
    assert res.status_code == 422, res.text
    body = res.json()
    assert "execution" in body
    assert body["execution"]["status"] == "failed"

    listed = await client.get("/api/submissions")
    assert listed.json()["total"] == 0


@pytest.mark.asyncio
async def test_submit_does_not_persist_on_timeout(client, stub_executor) -> None:
    stub_executor.behavior = "timeout"
    res = await client.post("/api/submit", json={"source_code": "while True: pass"})
    assert res.status_code == 422
    body = res.json()
    assert body["execution"]["status"] == "timeout"

    listed = await client.get("/api/submissions")
    assert listed.json()["total"] == 0
