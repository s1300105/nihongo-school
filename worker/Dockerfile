# Worker image: Python + ffmpeg (audio) + Chromium and Japanese fonts (PDF).
# Build from the repository root so prompts/ and schemas/ are included:
#   docker build -f worker/Dockerfile -t nihongo-worker .
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg fonts-noto-cjk ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

WORKDIR /app/worker
COPY worker/pyproject.toml worker/uv.lock ./
RUN uv sync --frozen --no-dev --extra pdf --no-install-project
RUN uv run --no-sync playwright install --with-deps chromium

COPY worker/ ./
COPY prompts/ /app/prompts/
COPY schemas/ /app/schemas/
RUN uv sync --frozen --no-dev --extra pdf

CMD ["uv", "run", "--no-sync", "nihongo-worker"]
