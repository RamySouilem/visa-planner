"""Where the watcher reads sources and keeps snapshots: the API's PostgreSQL tables."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from typing import Protocol


@dataclass(frozen=True)
class WatchedSource:
    id: str
    key: str
    url: str
    title: str
    publisher: str


@dataclass(frozen=True)
class Snapshot:
    id: str
    content_hash: str
    extracted_text: str


class Store(Protocol):
    def watched_sources(self) -> list[WatchedSource]: ...
    def latest_snapshot(self, source_id: str) -> Snapshot | None: ...
    def add_snapshot(
        self, source_id: str, http_status: int, content_hash: str, text: str
    ) -> str: ...
    def add_change(self, source_id: str, prev_id: str, new_id: str, summary: str) -> str: ...


class PostgresStore:
    """Writes the same tables Prisma manages in apps/api. Ids are generated here because the
    Prisma schema generates them in the client, not in the database."""

    def __init__(self, conn) -> None:  # a psycopg.Connection
        self.conn = conn

    def watched_sources(self) -> list[WatchedSource]:
        rows = self.conn.execute(
            "SELECT id::text, key, url, title, publisher FROM sources WHERE watched ORDER BY key"
        ).fetchall()
        return [WatchedSource(*row) for row in rows]

    def latest_snapshot(self, source_id: str) -> Snapshot | None:
        row = self.conn.execute(
            "SELECT id::text, content_hash, extracted_text FROM source_snapshots"
            " WHERE source_id = %s ORDER BY fetched_at DESC LIMIT 1",
            (source_id,),
        ).fetchone()
        return Snapshot(*row) if row else None

    def add_snapshot(self, source_id: str, http_status: int, content_hash: str, text: str) -> str:
        snapshot_id = str(uuid.uuid4())
        self.conn.execute(
            "INSERT INTO source_snapshots"
            " (id, source_id, http_status, content_hash, extracted_text)"
            " VALUES (%s, %s, %s, %s, %s)",
            (snapshot_id, source_id, http_status, content_hash, text),
        )
        return snapshot_id

    def add_change(self, source_id: str, prev_id: str, new_id: str, summary: str) -> str:
        change_id = str(uuid.uuid4())
        self.conn.execute(
            "INSERT INTO source_changes"
            " (id, source_id, prev_snapshot_id, new_snapshot_id, diff_summary)"
            " VALUES (%s, %s, %s, %s, %s)",
            (change_id, source_id, prev_id, new_id, summary),
        )
        return change_id


@dataclass
class MemoryStore:
    """In-memory store for tests and dry runs."""

    sources: list[WatchedSource] = field(default_factory=list)
    snapshots: dict[str, list[Snapshot]] = field(default_factory=dict)
    changes: list[tuple[str, str, str, str]] = field(default_factory=list)

    def watched_sources(self) -> list[WatchedSource]:
        return list(self.sources)

    def latest_snapshot(self, source_id: str) -> Snapshot | None:
        history = self.snapshots.get(source_id)
        return history[-1] if history else None

    def add_snapshot(self, source_id: str, http_status: int, content_hash: str, text: str) -> str:
        snapshot = Snapshot(str(uuid.uuid4()), content_hash, text)
        self.snapshots.setdefault(source_id, []).append(snapshot)
        return snapshot.id

    def add_change(self, source_id: str, prev_id: str, new_id: str, summary: str) -> str:
        self.changes.append((source_id, prev_id, new_id, summary))
        return str(uuid.uuid4())
