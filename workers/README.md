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
   diff that lists new numbers, then opens a GitHub issue labelled `source-change`.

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

## Schedule

[`.github/workflows/watch-sources.yml`](../.github/workflows/watch-sources.yml) runs daily at
05:17 UTC, free on GitHub-hosted runners. Scheduled runs start once the repository has:

- the variable `WATCHER_ENABLED` set to `true`, and
- the secret `DATABASE_URL`, pointing at the database that keeps the snapshots (Neon's free plan,
  set up with M6).

Until then, a manual run (Actions → Watch official sources → Run workflow) uses a throwaway
database with the seed and only checks that every source can be fetched and read.

## Checks

```bash
uv run ruff check .
uv run ruff format --check .
uv run pytest     # the PostgreSQL store tests run when DATABASE_URL is set; CI runs them
```
