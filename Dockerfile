# PageSense API container
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/home/pagesense/.cache/huggingface

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN python -m pip install --upgrade pip \
    && python -m pip install -r backend/requirements.txt

RUN useradd --create-home --shell /usr/sbin/nologin pagesense \
    && mkdir -p /home/pagesense/.cache/huggingface \
    && chown -R pagesense:pagesense /app /home/pagesense

COPY --chown=pagesense:pagesense backend ./backend

USER pagesense

# Render provides PORT at runtime. The default supports local Docker runs.
CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
