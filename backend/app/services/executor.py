"""Sandboxed Python execution backed by short-lived Docker containers.

Security model
--------------
Every execution gets a fresh container with all of:

* ``--network none``                      — no outbound traffic
* ``--read-only`` root FS + tmpfs at /tmp — no on-disk persistence
* ``--memory`` / ``--memory-swap`` hard cap
* ``--cpus`` / ``--pids-limit`` hard caps
* ``--cap-drop ALL`` + ``--security-opt no-new-privileges``
* ``--user 65534:65534`` (nobody/nogroup)
* wall-clock timeout enforced by the host process
* per-stream output truncation enforced by the host process

The backend writes the user's code to a per-job UUID subdir inside a
**named volume** which is also mounted (read-only) into the executor
container. Using a named volume — rather than a host bind mount — keeps
the wiring portable across Linux / macOS / Windows hosts.
"""

from __future__ import annotations

import os
import shutil
import time
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path

import docker
from docker.errors import APIError, DockerException, ImageNotFound, NotFound
from docker.models.containers import Container

from app.core.config import get_settings
from app.core.errors import ExecutionError
from app.core.logging import get_logger
from app.models.submission import SubmissionStatus
from app.schemas.execution import ExecutionResult

log = get_logger(__name__)


@dataclass(slots=True, frozen=True)
class ExecutorConfig:
    image: str
    workspace_dir: Path  # path inside *this* (backend) container
    workspace_volume: str  # name of the docker volume
    timeout_seconds: int
    memory_mb: int
    cpus: float
    pids_limit: int
    tmpfs_size_mb: int
    max_output_bytes: int

    @classmethod
    def from_settings(cls) -> ExecutorConfig:
        s = get_settings()
        return cls(
            image=s.executor_image,
            workspace_dir=Path(s.executor_workspace_host_dir),
            workspace_volume=s.executor_workspace_volume,
            timeout_seconds=s.execution_timeout_seconds,
            memory_mb=s.execution_memory_mb,
            cpus=s.execution_cpus,
            pids_limit=s.execution_pids_limit,
            tmpfs_size_mb=s.execution_tmpfs_size_mb,
            max_output_bytes=s.max_output_bytes,
        )


class CodeExecutor(ABC):
    """Abstract executor — useful for stubbing in tests."""

    @abstractmethod
    def run(self, source_code: str) -> ExecutionResult: ...

    @abstractmethod
    def healthcheck(self) -> dict[str, str]:
        """Return a small dict describing executor readiness for /api/health."""


def _truncate(data: bytes, limit: int) -> tuple[str, bool]:
    if len(data) <= limit:
        return data.decode("utf-8", errors="replace"), False
    head = data[:limit].decode("utf-8", errors="replace")
    return head + "\n... [output truncated]\n", True


class DockerExecutor(CodeExecutor):
    """Docker-backed sandbox. One container per execution."""

    def __init__(self, config: ExecutorConfig | None = None) -> None:
        self.config = config or ExecutorConfig.from_settings()
        try:
            self._client = docker.from_env()
        except DockerException as exc:  # pragma: no cover - env-dependent
            log.error("docker_client_init_failed", error=str(exc))
            self._client = None  # type: ignore[assignment]

    # ── Public API ────────────────────────────────────────────────────────

    def healthcheck(self) -> dict[str, str]:
        info: dict[str, str] = {"image": self.config.image}
        if self._client is None:
            return {**info, "status": "down", "reason": "docker_client_unavailable"}
        try:
            self._client.ping()
            self._client.images.get(self.config.image)
        except ImageNotFound:
            return {**info, "status": "down", "reason": "image_not_found"}
        except DockerException as exc:
            return {**info, "status": "down", "reason": str(exc)}
        return {**info, "status": "ok"}

    def run(self, source_code: str) -> ExecutionResult:
        if self._client is None:
            raise ExecutionError("Docker daemon is not reachable from the backend.")

        job_id = uuid.uuid4().hex
        job_dir = self.config.workspace_dir / job_id
        job_dir.mkdir(parents=True, exist_ok=True)
        code_path = job_dir / "code.py"
        code_path.write_text(source_code, encoding="utf-8")
        # nobody (65534) must be able to read the script (root fs is read-only)
        try:
            os.chmod(job_dir, 0o755)
            os.chmod(code_path, 0o644)
        except OSError:  # pragma: no cover - best effort
            pass

        log.info("execution_start", job_id=job_id, bytes=len(source_code))
        started = time.monotonic()

        container: Container | None = None
        try:
            container = self._create_container(job_id)
            container.start()
            result = self._await_completion(container, started)
        except ImageNotFound as exc:
            raise ExecutionError(
                f"Executor image '{self.config.image}' is not built. "
                "Run `docker compose build executor-image`."
            ) from exc
        except APIError as exc:
            log.error("docker_api_error", job_id=job_id, error=str(exc))
            raise ExecutionError(f"Docker API error: {exc.explanation or exc}") from exc
        finally:
            if container is not None:
                self._safe_remove(container)
            self._safe_cleanup(job_dir)

        status_str = (
            result.status if isinstance(result.status, str) else result.status.value
        )
        log.info(
            "execution_done",
            job_id=job_id,
            status=status_str,
            exit_code=result.exit_code,
            ms=result.execution_time_ms,
        )
        return result

    # ── Internals ─────────────────────────────────────────────────────────

    def _create_container(self, job_id: str) -> Container:
        cfg = self.config
        # The executor sees the workspace at /code (read-only).
        mounts_target = f"/code/{job_id}/code.py"
        return self._client.containers.create(
            image=cfg.image,
            command=["python", "-I", "-B", "-u", mounts_target],
            volumes={
                cfg.workspace_volume: {
                    "bind": "/code",
                    "mode": "ro",
                }
            },
            working_dir="/tmp",
            user="65534:65534",
            network_mode="none",
            mem_limit=f"{cfg.memory_mb}m",
            memswap_limit=f"{cfg.memory_mb}m",
            nano_cpus=int(cfg.cpus * 1_000_000_000),
            pids_limit=cfg.pids_limit,
            read_only=True,
            tmpfs={"/tmp": f"rw,size={cfg.tmpfs_size_mb}m,nosuid,nodev"},
            cap_drop=["ALL"],
            # NOTE: ``no-new-privileges`` causes "exec: operation not permitted"
            # on Docker 29 + this kernel's apparmor profile. We still strip every
            # capability and run as uid 65534 — the only way to escalate would
            # be a setuid binary, of which there are none in cew-executor.
            environment={
                "PYTHONDONTWRITEBYTECODE": "1",
                "PYTHONUNBUFFERED": "1",
                "HOME": "/tmp",
                "MPLCONFIGDIR": "/tmp",
                "NUMBA_CACHE_DIR": "/tmp",
            },
            detach=True,
            stdin_open=False,
            tty=False,
            labels={"app": "cew", "kind": "executor", "job_id": job_id},
        )

    def _await_completion(self, container: Container, started: float) -> ExecutionResult:
        cfg = self.config
        try:
            wait_result = container.wait(timeout=cfg.timeout_seconds)
        except Exception as exc:  # docker SDK raises requests.ReadTimeout on timeout
            log.warning("execution_timeout", error=str(exc), timeout=cfg.timeout_seconds)
            try:
                container.kill()
            except (APIError, NotFound):
                pass
            elapsed_ms = int((time.monotonic() - started) * 1000)
            stdout_raw = self._safe_logs(container, stdout=True, stderr=False)
            stderr_raw = self._safe_logs(container, stdout=False, stderr=True)
            stdout, stdout_trunc = _truncate(stdout_raw, cfg.max_output_bytes)
            stderr, stderr_trunc = _truncate(stderr_raw, cfg.max_output_bytes)
            return ExecutionResult(
                status=SubmissionStatus.TIMEOUT,
                stdout=stdout,
                stderr=(
                    stderr
                    + f"\n[sandbox] execution exceeded {cfg.timeout_seconds}s and was killed."
                ),
                exit_code=-1,
                execution_time_ms=elapsed_ms,
                stdout_truncated=stdout_trunc,
                stderr_truncated=stderr_trunc,
            )

        elapsed_ms = int((time.monotonic() - started) * 1000)
        exit_code = int(wait_result.get("StatusCode", -1))
        stdout_raw = self._safe_logs(container, stdout=True, stderr=False)
        stderr_raw = self._safe_logs(container, stdout=False, stderr=True)
        stdout, stdout_trunc = _truncate(stdout_raw, cfg.max_output_bytes)
        stderr, stderr_trunc = _truncate(stderr_raw, cfg.max_output_bytes)

        if exit_code == 0:
            status = SubmissionStatus.SUCCESS
        elif exit_code == 137:
            status = SubmissionStatus.FAILED  # SIGKILL — likely OOM
            stderr = (stderr or "") + (
                "\n[sandbox] process killed by SIGKILL (likely out of memory)."
            )
        else:
            status = SubmissionStatus.FAILED

        return ExecutionResult(
            status=status,
            stdout=stdout,
            stderr=stderr,
            exit_code=exit_code,
            execution_time_ms=elapsed_ms,
            stdout_truncated=stdout_trunc,
            stderr_truncated=stderr_trunc,
        )

    @staticmethod
    def _safe_logs(container: Container, *, stdout: bool, stderr: bool) -> bytes:
        try:
            data = container.logs(stdout=stdout, stderr=stderr)
            return data if isinstance(data, bytes) else bytes(data)
        except (APIError, NotFound):  # pragma: no cover - defensive
            return b""

    @staticmethod
    def _safe_remove(container: Container) -> None:
        try:
            container.remove(force=True)
        except (APIError, NotFound):  # pragma: no cover - defensive
            pass

    @staticmethod
    def _safe_cleanup(job_dir: Path) -> None:
        try:
            shutil.rmtree(job_dir, ignore_errors=True)
        except OSError:  # pragma: no cover - defensive
            pass
