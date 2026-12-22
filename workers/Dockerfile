# The source watcher for docker compose (`docker compose --profile watcher up -d`).
FROM python:3.13-slim

RUN pip install --no-cache-dir "uv>=0.9,<1"

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1

# Dependencies first, so code changes do not reinstall them.
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --locked --no-dev --no-install-project
COPY src ./src
RUN uv sync --locked --no-dev

RUN useradd --create-home watcher
USER watcher
CMD ["uv", "run", "--no-sync", "python", "-m", "visa_workers.watch", "--every-hours", "24"]
