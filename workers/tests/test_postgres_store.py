"""Runs against the API's real schema. CI runs it in the API e2e job after the Prisma migrations
and the seed; locally it needs DATABASE_URL (see .env.example)."""

import os

import pytest

from visa_workers.store import PostgresStore

DATABASE_URL = os.environ.get("DATABASE_URL")
pytestmark = pytest.mark.skipif(not DATABASE_URL, reason="needs DATABASE_URL with the API schema")


@pytest.fixture
def store():
    import psycopg

    with psycopg.connect(DATABASE_URL) as conn:
        yield PostgresStore(conn)
        conn.rollback()  # leave the database as it was


def test_reads_watched_sources_from_the_seed(store):
    keys = [s.key for s in store.watched_sources()]
    assert "de-aufenthg-18g" in keys
    assert "de-bmi-blue-card-2026" not in keys  # a PDF, not watched


def test_snapshots_and_changes_round_trip(store):
    source = next(s for s in store.watched_sources() if s.key == "de-aufenthg-18g")
    first = store.add_snapshot(source.id, 200, "a" * 64, "old text")
    second = store.add_snapshot(source.id, 200, "b" * 64, "new text")
    latest = store.latest_snapshot(source.id)
    assert latest is not None
    assert latest.id in (first, second)  # same transaction, so fetched_at can tie
    change_id = store.add_change(source.id, first, second, "- old text\n+ new text")
    status = store.conn.execute(
        "SELECT status::text FROM source_changes WHERE id = %s", (change_id,)
    ).fetchone()
    assert status == ("OPEN",)
