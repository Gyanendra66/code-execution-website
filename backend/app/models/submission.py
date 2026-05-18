"""Submission ORM model."""

from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy import (
    Enum as SAEnum,
)
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from sqlalchemy.types import TypeDecorator

from app.db.base import Base


class SubmissionStatus(str, enum.Enum):
    """The outcome of an execution attempt."""

    SUCCESS = "success"
    FAILED = "failed"  # process exited with non-zero
    TIMEOUT = "timeout"
    ERROR = "error"  # sandbox infrastructure error


class _UUIDType(TypeDecorator):
    """Cross-DB UUID: native PG UUID, CHAR(36) on SQLite (tests)."""

    impl = PGUUID
    cache_ok = True

    def load_dialect_impl(self, dialect):  # type: ignore[override]
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PGUUID(as_uuid=True))
        return dialect.type_descriptor(String(36))

    def process_bind_param(self, value, dialect):  # type: ignore[override]
        if value is None:
            return None
        if isinstance(value, uuid.UUID):
            return value if dialect.name == "postgresql" else str(value)
        return uuid.UUID(str(value)) if dialect.name == "postgresql" else str(value)

    def process_result_value(self, value, dialect):  # type: ignore[override]
        if value is None:
            return None
        return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[uuid.UUID] = mapped_column(
        _UUIDType(),
        primary_key=True,
        default=uuid.uuid4,
    )
    source_code: Mapped[str] = mapped_column(Text, nullable=False)
    stdout: Mapped[str] = mapped_column(Text, nullable=False, default="")
    stderr: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[SubmissionStatus] = mapped_column(
        SAEnum(
            SubmissionStatus,
            name="submission_status",
            native_enum=True,
            # Use the lowercase .value of each enum member as the DB literal,
            # matching the ``CREATE TYPE submission_status AS ENUM(...)`` in
            # the Alembic migration. Default would be ``.name`` (uppercase).
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        nullable=False,
    )
    exit_code: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    execution_time_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    __table_args__ = (Index("ix_submissions_created_at", "created_at"),)

    def __repr__(self) -> str:  # pragma: no cover - debug only
        return f"<Submission id={self.id} status={self.status.value}>"
