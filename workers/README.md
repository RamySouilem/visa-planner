# Workers

Python workers for Visa Planner. V1 has one worker, the source watcher: it fetches each official
source on a schedule, stores a snapshot, compares it with the last one and raises an alert when the
content changes. A human reviews every alert before any threshold in the database changes.

## How the watcher works

1. Reads the sources with `watched = true` from the API's database (`sources` table). PDFs in the
   Federal Gazette are not watched: a published notice does not change, a new one is published.
2. Fetches each page over HTTPS with a clear user agent (`WATCHER_USER_AGENT`), after checking the
   site's `robots.txt`. Only HTML is accepted.
3. Extracts the content text (`extract.py`). For gesetze-im-internet.de it reads only the norm
   (`div.jnnorm`), so menu or footer edits do not count. If that element disappears, it falls back
   to `<main>` or the whole page and says so in the alert.
4. Normalizes the text and compares its SHA-256 with the last snapshot (`fingerprint.py`). The
   first snapshot of a source is stored without an alert.
5. On a change, stores the new snapshot and a `source_changes` row (status `OPEN`) with a short
   diff that lists new numbers, then prints the alert (or opens a GitHub issue labelled
   `source-change` with `--github-issues`).
6. While the change is `OPEN`, saved jobs whose result uses a threshold from that source show it
   as "being reviewed" on the extension's Saved jobs page. Once a person adds the new row, the API's
   queue worker rechecks those jobs within the hour and alerts on any changed result.

## Running it

```bash
cp ../.env.example ../.env            # DATABASE_URL for the local docker compose database
uv sync
uv run python -m visa_workers.watch --dry-run         # fetch and print, write nothing
uv run python -m visa_workers.watch                   # store snapshots, print alerts
uv run python -m visa_workers.watch --only de-aufenthg-18g
```

`--github-issues` opens issues instead of printing; it needs `GITHUB_REPOSITORY` and
`GITHUB_TOKEN`, which GitHub Actions provides.

## Daily schedule on your machine

The watcher runs in docker compose. Migrate and seed the database once (see the root README), then:

```bash
docker compose --profile watcher up -d --build   # checks every source now, then every 24 hours
docker compose logs -f watcher                   # alerts and errors appear here
```

Each run prints a line per alert with the diff and the review checklist, and every change is
also a `source_changes` row with status `OPEN`. To get GitHub issues instead, run it with
`--github-issues` and set `GITHUB_REPOSITORY` and `GITHUB_TOKEN` (a token with `issues: write`).

It runs locally on purpose: gesetze-im-internet.de refuses connections from many GitHub-hosted
runners (every connection timed out in 2 of 3 test runs on 2026-12-22). The manual workflow
[`.github/workflows/watch-sources.yml`](../.github/workflows/watch-sources.yml) stays as a dry-run
check for the other publishers.

## Checks

```bash
uv run ruff check .
uv run ruff format --check .
uv run pytest     # the PostgreSQL store tests run when DATABASE_URL is set; CI runs them
```
