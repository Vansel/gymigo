FROM node:24-bookworm-slim AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi; \
    npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 GYMIGO_STATIC_DIR=/app/static
COPY backend/requirements.txt ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then \
      cat /etc/ssl/certs/ca-certificates.crt /run/secrets/proxy_ca >/tmp/gymigo-ca.pem; \
      export PIP_CERT=/tmp/gymigo-ca.pem; \
    fi; \
    pip install --no-cache-dir --require-hashes -r requirements.txt && rm -f /tmp/gymigo-ca.pem
COPY backend/gymigo/ ./gymigo/
COPY --from=frontend-build /build/dist/ ./static/
RUN useradd --system --uid 10001 gymigo
USER gymigo
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4)"]
CMD ["uvicorn", "gymigo.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
