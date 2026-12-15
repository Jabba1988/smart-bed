# Конфигурация бэкенда «Умный матрас» (Python)
import os
from pathlib import Path


def _bool(name: str, default: str = "true") -> bool:
    return os.environ.get(name, default).lower() not in ("false", "0", "no", "off")


class _Cfg:
    # Порт и хост HTTP-сервера
    PORT = int(os.environ.get("PORT", "3000"))
    HOST = os.environ.get("HOST", "0.0.0.0")

    # DEMO_MODE=true — встроенный симулятор (для презентаций).
    # DEMO_MODE=false — продакшн: данные приходят с реальных матрасов
    # через POST /api/ingest.
    DEMO_MODE = _bool("DEMO_MODE", "true")

    # Каталог хранения данных (в Docker — том /data)
    DATA_DIR = os.environ.get("DATA_DIR") or str(Path(__file__).resolve().parent.parent / "data")

    # Необязательный токен шлюза матрасов: если задан, /api/ingest
    # требует заголовок X-Device-Token с этим значением.
    INGEST_TOKEN = os.environ.get("INGEST_TOKEN", "")

    # Скорость времени в демо-режиме (минут отделения за реальную секунду ×60)
    DEMO_SPEED = int(os.environ.get("DEMO_SPEED", "60"))

    # Регламент смены положения, мин (профилактика пролежней)
    TURN_LIMIT = int(os.environ.get("TURN_LIMIT", "120"))


cfg = _Cfg()
