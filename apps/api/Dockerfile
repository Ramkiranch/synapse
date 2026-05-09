# syntax=docker/dockerfile:1.7
FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1

# WeasyPrint runtime deps (pango, cairo) + libffi/gobject. Without these,
# `import weasyprint` raises OSError at PDF render time.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz0b libcairo2 \
      libffi8 libgdk-pixbuf-2.0-0 fonts-dejavu-core shared-mime-info \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY apps/api/requirements.txt .
RUN pip install -r requirements.txt

COPY apps/api/src /app/src
COPY apps/api/pyproject.toml /app/pyproject.toml

ENV PYTHONPATH=/app/src

EXPOSE 8000

CMD ["uvicorn", "synapse_api.main:app", "--host", "0.0.0.0", "--port", "8000"]
