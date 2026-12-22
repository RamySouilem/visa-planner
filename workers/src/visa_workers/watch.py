"""The source watcher: fetch every watched source, snapshot it and alert on content changes.

Usage:
    uv run python -m visa_workers.watch --dry-run       # fetch and print, write nothing
    uv run python -m visa_workers.watch                 # store snapshots, print alerts
    uv run python -m visa_workers.watch --github-issues # also open GitHub issues
    uv run python -m visa_workers.watch --every-hours 24 # keep running, check daily
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from dataclasses import dataclass, field

from .alerts import ChangeAlert, GitHubIssueNotifier, Notifier, PrintNotifier
from .diff import summarize_diff
from .extract import extract_text
from .fetch import DEFAULT_USER_AGENT, Fetcher, FetchError, make_client
from .fingerprint import check_for_change, normalize_text
from .store import MemoryStore, PostgresStore, Store


@dataclass
class WatchReport:
    first_snapshots: list[str] = field(default_factory=list)
    unchanged: list[str] = field(default_factory=list)
    changed: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    # key → which part of the page the text came from and its length, for checking selectors
    read: dict[str, str] = field(default_factory=dict)

    def markdown(self) -> str:
        lines = [
            "| Source | Result | Text read from |",
            "| --- | --- | --- |",
        ]
        for label, keys in (
            ("first snapshot", self.first_snapshots),
            ("unchanged", self.unchanged),
            ("changed", self.changed),
        ):
            lines += [f"| `{key}` | {label} | {self.read.get(key, '')} |" for key in keys]
        lines += [
            f"| `{e.split(':', 1)[0]}` | error: {e.split(':', 1)[1].strip()} | |"
            for e in self.errors
        ]
        return "\n".join(lines) + "\n"


def watch_sources(
    store: Store, fetcher: Fetcher, notifier: Notifier, only: str | None = None
) -> WatchReport:
    report = WatchReport()
    for source in store.watched_sources():
        if only and source.key != only:
            continue
        try:
            page = fetcher.fetch(source.url)
        except FetchError as error:
            report.errors.append(f"{source.key}: {error}")
            continue
        text, scope = extract_text(page.text, page.url)
        if not text:
            report.errors.append(f"{source.key}: no text found on the page")
            continue

        report.read[source.key] = f"{scope}, {len(text)} characters"
        previous = store.latest_snapshot(source.id)
        check = check_for_change(previous.content_hash if previous else None, text)
        if previous is not None and not check.changed:
            report.unchanged.append(source.key)
            continue

        snapshot_id = store.add_snapshot(
            source.id, page.status, check.current, normalize_lines(text)
        )
        if previous is None:
            report.first_snapshots.append(source.key)
            continue

        summary = summarize_diff(previous.extracted_text, normalize_lines(text))
        change_id = store.add_change(source.id, previous.id, snapshot_id, summary)
        notifier.send(
            ChangeAlert(source=source, summary=summary, change_id=change_id, extracted_from=scope)
        )
        report.changed.append(source.key)
    return report


def normalize_lines(text: str) -> str:
    """Normalize each line like the fingerprint does, but keep line breaks for readable diffs."""
    return "\n".join(normalize_text(line) for line in text.splitlines())


def run_once(args: argparse.Namespace) -> int:
    user_agent = os.environ.get("WATCHER_USER_AGENT", DEFAULT_USER_AGENT)
    with make_client() as client:
        fetcher = Fetcher(client, user_agent)
        notifier: Notifier = PrintNotifier()
        if args.github_issues:
            repository, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
            if not repository or not token:
                print("--github-issues needs GITHUB_REPOSITORY and GITHUB_TOKEN", file=sys.stderr)
                return 2
            notifier = GitHubIssueNotifier(client, repository, token)

        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            print("DATABASE_URL is not set (see .env.example)", file=sys.stderr)
            return 2

        import psycopg

        with psycopg.connect(database_url) as conn:
            sources = PostgresStore(conn).watched_sources()
            if args.dry_run:
                # Read the source list, but keep every snapshot in memory.
                store: Store = MemoryStore(sources=sources)
                report = watch_sources(store, fetcher, notifier, args.only)
                conn.rollback()
            else:
                report = watch_sources(PostgresStore(conn), fetcher, notifier, args.only)
                conn.commit()

    print(
        f"first snapshots: {len(report.first_snapshots)}, unchanged: {len(report.unchanged)},"
        f" changed: {len(report.changed)}, errors: {len(report.errors)}",
        flush=True,
    )
    for error in report.errors:
        print(f"error: {error}", file=sys.stderr, flush=True)
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as summary:
            summary.write("## Official sources\n\n" + report.markdown())
    checked = len(report.first_snapshots) + len(report.unchanged) + len(report.changed)
    return 1 if report.errors and checked == 0 else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--dry-run", action="store_true", help="fetch and extract only; no database"
    )
    parser.add_argument(
        "--github-issues", action="store_true", help="open a GitHub issue per change"
    )
    parser.add_argument("--only", help="watch a single source key")
    parser.add_argument(
        "--every-hours",
        type=float,
        help="keep running and check again after this many hours (used by docker compose)",
    )
    args = parser.parse_args(argv)

    if args.every_hours is None:
        return run_once(args)
    while True:
        started = time.strftime("%Y-%m-%d %H:%M:%S %Z")
        print(f"[{started}] checking official sources", flush=True)
        try:
            run_once(args)
        except Exception as error:  # keep the schedule alive; the next run may succeed
            print(f"run failed: {error}", file=sys.stderr, flush=True)
        time.sleep(args.every_hours * 3600)


if __name__ == "__main__":
    sys.exit(main())
