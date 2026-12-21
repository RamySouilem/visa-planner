# Workers

Python workers for Visa Planner. V1 has one worker, the source watcher: it fetches each official
source on a schedule, stores a snapshot, compares it with the last one and raises an alert when the
content changes. A human reviews every alert before any threshold in the database changes.

```bash
uv sync
uv run ruff check .
uv run ruff format --check .
uv run pytest
```
