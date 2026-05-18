"""API tests — POST /api/execute."""

from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_execute_success(client, stub_executor) -> None:
    res = await client.post("/api/execute", json={"source_code": "print('hi')"})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["status"] == "success"
    assert body["stdout"] == "ok\n"
    assert body["exit_code"] == 0
    assert body["execution_time_ms"] == 12
    assert stub_executor.calls == ["print('hi')"]


@pytest.mark.asyncio
async def test_execute_failure_returns_200_with_failed_status(client, stub_executor) -> None:
    stub_executor.behavior = "failed"
    res = await client.post("/api/execute", json={"source_code": "raise SystemExit(1)"})
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "failed"
    assert body["exit_code"] == 1


@pytest.mark.asyncio
async def test_execute_timeout(client, stub_executor) -> None:
    stub_executor.behavior = "timeout"
    res = await client.post("/api/execute", json={"source_code": "while True: pass"})
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "timeout"
    assert body["exit_code"] == -1


@pytest.mark.asyncio
async def test_execute_validates_payload(client) -> None:
    res = await client.post("/api/execute", json={})
    assert res.status_code == 422
    body = res.json()
    assert body["error"]["code"] == "validation_failed"


@pytest.mark.asyncio
async def test_execute_rejects_extra_fields(client) -> None:
    res = await client.post("/api/execute", json={"source_code": "x", "language": "js"})
    assert res.status_code == 422


@pytest.mark.asyncio
async def test_execute_rejects_oversize_code(client) -> None:
    big = "a" * (64 * 1024 + 1)
    res = await client.post("/api/execute", json={"source_code": big})
    assert res.status_code == 422
