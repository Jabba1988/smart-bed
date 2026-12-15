# ============================================================
# «Умный матрас» — портал медсестры. Бэкенд: Python / FastAPI
# ============================================================
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# зависимости
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# код бэкенда и фронтенд
COPY backend ./backend
COPY public ./public

# том для хранилища (пациенты, история, журнал)
VOLUME ["/app/data"]
ENV DATA_DIR=/app/data

# не от root
RUN useradd -m nurse && chown -R nurse:nurse /app
USER nurse

EXPOSE 3000

# DEMO_MODE=false — продакшн (данные с реальных матрасов через /api/ingest)
# INGEST_TOKEN — секрет для X-Device-Token при приёме телеметрии
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:3000/api/health', timeout=3).status==200 else 1)"

CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "3000", "--workers", "1"]
