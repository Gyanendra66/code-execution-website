"""Application configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. All values can be overridden via env vars."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # ── App ──
    app_name: str = "Code Execution Website"
    environment: Literal["development", "production", "test"] = "development"
    api_prefix: str = "/api"
    # NoDecode → pydantic-settings won't try to JSON-parse the raw env var,
    # so a plain comma-separated string is passed through to _split_cors below.
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://localhost:5173"]
    )

    # ── Database ──
    # Default uses asyncpg driver for Postgres in compose;
    # tests override via DATABASE_URL=sqlite+aiosqlite:///:memory:
    database_url: str = "postgresql+asyncpg://cew:cew@db:5432/cew"
    db_echo: bool = False

    # ── Executor ──
    executor_image: str = "cew-executor:latest"
    executor_workspace_volume: str = "cew_executor_workspace"
    executor_workspace_host_dir: str = "/workspace"
    execution_timeout_seconds: int = 10
    execution_memory_mb: int = 256
    execution_cpus: float = 0.5
    execution_pids_limit: int = 64
    execution_tmpfs_size_mb: int = 64
    docker_host: str = "unix:///var/run/docker.sock"

    # ── Limits ──
    max_code_bytes: int = 64 * 1024  # 64 KB
    max_output_bytes: int = 100 * 1024  # 100 KB per stream
    rate_limit_per_minute: int = 30

    # ── Logging ──
    log_level: str = "INFO"
    log_json: bool = False

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_cors(cls, value: object) -> object:
        if isinstance(value, str):
            return [s.strip() for s in value.split(",") if s.strip()]
        return value


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
