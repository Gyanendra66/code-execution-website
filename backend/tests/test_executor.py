"""Unit tests for DockerExecutor.

These exercise the executor *without* a real Docker daemon by faking the
docker-py client + container objects. The integration with a real daemon is
covered by the end-to-end smoke checks documented in the README.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any
from unittest.mock import MagicMock

import pytest

from app.models.submission import SubmissionStatus
from app.services.executor import DockerExecutor, ExecutorConfig, _truncate


# ── Helpers ──────────────────────────────────────────────────────────


def _fake_container(
    *,
    exit_code: int = 0,
    stdout: bytes = b"hello\n",
    stderr: bytes = b"",
    raise_on_wait: Exception | None = None,
) -> MagicMock:
    container = MagicMock()
    if raise_on_wait is not None:
        container.wait.side_effect = raise_on_wait
    else:
        container.wait.return_value = {"StatusCode": exit_code}

    def logs(**kwargs: Any) -> bytes:
        if kwargs.get("stdout"):
            return stdout
        if kwargs.get("stderr"):
            return stderr
        return stdout + stderr

    container.logs.side_effect = logs
    return container


def _executor_with(client: MagicMock, tmp_path: Path) -> DockerExecutor:
    cfg = ExecutorConfig(
        image="cew-executor:latest",
        workspace_dir=tmp_path,
        workspace_volume="cew_executor_workspace",
        timeout_seconds=2,
        memory_mb=128,
        cpus=0.5,
        pids_limit=64,
        tmpfs_size_mb=32,
        max_output_bytes=1024,
    )
    ex = DockerExecutor(config=cfg)
    ex._client = client  # type: ignore[attr-defined]
    return ex


# ── _truncate ────────────────────────────────────────────────────────


def test_truncate_keeps_short_content() -> None:
    text, trunc = _truncate(b"abc", 1024)
    assert text == "abc"
    assert trunc is False


def test_truncate_clips_long_content() -> None:
    text, trunc = _truncate(b"x" * 2000, 100)
    assert trunc is True
    assert "output truncated" in text
    assert len(text) > 100  # marker bytes added


def test_truncate_handles_non_utf8() -> None:
    text, _ = _truncate(b"\xff\xfe\xfd", 1024)
    assert isinstance(text, str)


# ── DockerExecutor.run — success path ─────────────────────────────────


def test_run_success(tmp_path: Path) -> None:
    client = MagicMock()
    client.containers.create.return_value = _fake_container(
        exit_code=0, stdout=b"hi\n", stderr=b""
    )
    ex = _executor_with(client, tmp_path)

    result = ex.run("print('hi')")
    assert result.status == SubmissionStatus.SUCCESS
    assert result.stdout == "hi\n"
    assert result.stderr == ""
    assert result.exit_code == 0
    # Workspace gets cleaned up.
    assert list(tmp_path.iterdir()) == []


def test_run_nonzero_exit_is_failed(tmp_path: Path) -> None:
    client = MagicMock()
    client.containers.create.return_value = _fake_container(
        exit_code=2, stdout=b"", stderr=b"boom\n"
    )
    ex = _executor_with(client, tmp_path)

    result = ex.run("raise SystemExit(2)")
    assert result.status == SubmissionStatus.FAILED
    assert result.exit_code == 2
    assert "boom" in result.stderr


def test_run_sigkill_exit_code_137(tmp_path: Path) -> None:
    client = MagicMock()
    client.containers.create.return_value = _fake_container(
        exit_code=137, stdout=b"", stderr=b""
    )
    ex = _executor_with(client, tmp_path)

    result = ex.run("x=[0]*10**10")
    assert result.status == SubmissionStatus.FAILED
    assert "SIGKILL" in result.stderr


def test_run_timeout(tmp_path: Path) -> None:
    # docker SDK raises requests.exceptions.ReadTimeout when wait times out.
    class _Timeout(Exception):
        pass

    container = _fake_container(raise_on_wait=_Timeout("timed out"))
    client = MagicMock()
    client.containers.create.return_value = container
    ex = _executor_with(client, tmp_path)

    result = ex.run("while True: pass")
    assert result.status == SubmissionStatus.TIMEOUT
    assert result.exit_code == -1
    assert "exceeded" in result.stderr.lower()
    # Container should be killed and removed.
    container.kill.assert_called_once()
    container.remove.assert_called_once()


def test_run_cleans_up_workspace_on_failure(tmp_path: Path) -> None:
    client = MagicMock()
    client.containers.create.side_effect = RuntimeError("boom")
    ex = _executor_with(client, tmp_path)

    with pytest.raises(Exception):
        ex.run("print(1)")
    # Even with an internal error the per-job dir must be cleaned up.
    assert list(tmp_path.iterdir()) == []
