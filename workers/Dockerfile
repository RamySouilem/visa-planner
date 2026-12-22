# The source watcher for docker compose (`docker compose --profile watcher up -d`).
FROM python:3.13-slim

# The uv binary from its official image: no pip install layer, and the version is pinned.
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /usr/local/bin/uv

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1

# Dependencies first, so code changes do not reinstall them.
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --locked --no-dev --no-install-project
COPY src ./src
RUN uv sync --locked --no-dev

RUN useradd --create-home watcher
USER watcher
# Run the virtualenv's Python directly: no uv process sits between Docker and the watcher.
ENV PATH="/app/.venv/bin:$PATH"
CMD ["python", "-m", "visa_workers.watch", "--every-hours", "24"]
