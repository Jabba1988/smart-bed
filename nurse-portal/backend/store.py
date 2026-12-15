# ============================================================
# «Умный матрас» — хранилище данных (Python)
# JSON-файл на диске с отложенной атомарной записью:
# реестр пациентов и матрасов, история показателей, события.
# Демо-симулятор и реальные матрасы пишут через один и тот же
# метод ingest() — конвейер общий.
# ============================================================
from __future__ import annotations

import json
import math
import os
import random
import threading
import time
from pathlib import Path

POS_LABELS = {
    "back": "на спине",
    "left": "на левом боку",
    "right": "на правом боку",
    "sitting": "сидя",
    "out": "вне постели",
}

HIST_CAP = 600    # максимум точек истории на пациента
PEV_CAP = 150     # событий на пациента
EVENTS_CAP = 300  # общий журнал отделения

# Стартовый состав отделения (только при первом запуске;
# дальше берётся из хранилища, редактируется через API)
SEED_PATIENTS = [
    dict(id=1, bed=1, ward=1, name="Иванова Мария Петровна", age=78,
         diagnosis="Инсульт, восстановительный период", baseHr=74, baseRr=16, turnEvery=105),
    dict(id=2, bed=2, ward=1, name="Сидоров Николай Андреевич", age=72,
         diagnosis="Перелом шейки бедра, 5-е сутки после операции", baseHr=68, baseRr=14, turnEvery=112),
    dict(id=3, bed=3, ward=1, name="Козлова Анна Сергеевна", age=65,
         diagnosis="ХОБЛ, дыхательная недостаточность", baseHr=80, baseRr=19, turnEvery=100),
    dict(id=4, bed=4, ward=2, name="Петров Василий Иванович", age=81,
         diagnosis="Деменция, риск падений", baseHr=71, baseRr=15, turnEvery=118),
    dict(id=5, bed=5, ward=2, name="Смирнова Ольга Николаевна", age=59,
         diagnosis="После холецистэктомии, 2-е сутки", baseHr=76, baseRr=17, turnEvery=108),
    dict(id=6, bed=6, ward=2, name="Фёдоров Игорь Павлович", age=70,
         diagnosis="ХСН, ИБС", baseHr=66, baseRr=14, turnEvery=115),
]


class Store:
    """Потокобезопасное (через RLock) хранилище отделения."""

    def __init__(self, data_dir: str, clock, turn_limit: int = 120):
        self.data_dir = Path(data_dir)
        self.file = self.data_dir / "ward_data.json"
        self.clock = clock                  # () -> минуты суток (float)
        self.turn_limit = turn_limit        # регламент смены положения, мин
        self.lock = threading.RLock()
        self._flush_due = False

        self.data = {
            "patients": [],
            "mattresses": {},      # mattressId -> bed
            "vitals": {},          # pid -> [{t, hr, rr, pos}]
            "posSince": {},        # pid -> t
            "lastTurn": {},        # pid -> t
            "patientEvents": {},   # pid -> [{t, type, text}]
            "wardEvents": [],      # общий журнал отделения
            "alertsSince": {},     # alertId -> t
        }
        self.alert_was_active: set[str] = set()
        self._load()

    # ---------- загрузка / сохранение ----------
    def _load(self) -> None:
        try:
            if self.file.exists():
                raw = json.loads(self.file.read_text(encoding="utf-8"))
                for k, v in raw.items():
                    if k in self.data:
                        self.data[k] = v
        except Exception as e:  # повреждённый файл — начинаем с нуля
            print("Хранилище повреждено, начинаю с нуля:", e)
        if not self.data["patients"]:
            self.data["patients"] = [dict(p) for p in SEED_PATIENTS]

    def _schedule_flush(self) -> None:
        self._flush_due = True

    def flush(self) -> None:
        """Атомарная запись на диск (tmp + rename). Вызывать периодически."""
        with self.lock:
            if not self._flush_due:
                return
            try:
                self.data_dir.mkdir(parents=True, exist_ok=True)
                tmp = self.file.with_suffix(".json.tmp")
                tmp.write_text(json.dumps(self.data, ensure_ascii=False), encoding="utf-8")
                os.replace(tmp, self.file)
                self._flush_due = False
            except Exception as e:
                print("Не удалось записать хранилище:", e)

    def now(self) -> float:
        return self.clock()

    # ---------- реестр пациентов ----------
    def list_patients(self) -> list[dict]:
        return sorted(self.data["patients"], key=lambda p: p["bed"])

    def get_patient(self, pid) -> dict | None:
        pid = int(pid)
        return next((p for p in self.data["patients"] if p["id"] == pid), None)

    def get_patient_by_bed(self, bed) -> dict | None:
        bed = int(bed)
        return next((p for p in self.data["patients"] if p["bed"] == bed), None)

    def resolve(self, pid=None, bed=None, mattress_id=None) -> dict | None:
        if pid is not None:
            return self.get_patient(pid)
        if bed is not None:
            return self.get_patient_by_bed(bed)
        if mattress_id is not None:
            bed_no = self.data["mattresses"].get(str(mattress_id))
            return self.get_patient_by_bed(bed_no) if bed_no is not None else None
        return None

    def next_patient_id(self) -> int:
        return max((p["id"] for p in self.data["patients"]), default=0) + 1

    def create_patient(self, *, name, age, diagnosis, bed, ward,
                       base_hr=72, base_rr=16, turn_every=110) -> dict:
        p = dict(
            id=self.next_patient_id(), bed=int(bed), ward=int(ward),
            name=name, age=int(age), diagnosis=diagnosis,
            baseHr=float(base_hr), baseRr=float(base_rr), turnEvery=float(turn_every),
        )
        self.data["patients"].append(p)
        self._init_state(p["id"])
        self.ward_event("info", f"Зарегистрирован пациент: {name} (койка {bed})")
        self._schedule_flush()
        return p

    def update_patient(self, pid, patch: dict) -> dict | None:
        p = self.get_patient(pid)
        if not p:
            return None
        for k, target in (("name", None), ("diagnosis", None), ("age", int), ("bed", int),
                          ("ward", int), ("baseHr", float), ("baseRr", float), ("turnEvery", float)):
            if patch.get(k) is not None:
                p[k] = target(patch[k]) if target else patch[k]
        self.ward_event("info", f"Изменены данные пациента {p['name']} (койка {p['bed']})")
        self._schedule_flush()
        return p

    def delete_patient(self, pid) -> dict | None:
        p = self.get_patient(pid)
        if not p:
            return None
        self.data["patients"] = [x for x in self.data["patients"] if x["id"] != p["id"]]
        pid = str(p["id"])
        self.data["vitals"].pop(pid, None)
        self.data["patientEvents"].pop(pid, None)
        self.data["posSince"].pop(pid, None)
        self.data["lastTurn"].pop(pid, None)
        self.ward_event("info", f"Пациент выписан: {p['name']} (койка {p['bed']})")
        self._schedule_flush()
        return p

    def bind_mattress(self, mattress_id, bed) -> None:
        self.data["mattresses"][str(mattress_id)] = int(bed)
        self.ward_event("info", f"Матрас {mattress_id} привязан к койке {bed}")
        self._schedule_flush()

    def _init_state(self, pid) -> None:
        pid = str(pid)
        t = self.now()
        self.data["vitals"].setdefault(pid, [])
        self.data["posSince"].setdefault(pid, t)
        self.data["lastTurn"].setdefault(pid, t)
        self.data["patientEvents"].setdefault(pid, [])

    # ---------- приём данных (общий конвейер демо и продакшна) ----------
    def ingest(self, *, pid=None, bed=None, mattress_id=None, t=None,
               hr=None, rr=None, pos=None) -> dict:
        p = self.resolve(pid=pid, bed=bed, mattress_id=mattress_id)
        if not p:
            return {"error": "patient not found"}
        pid = str(p["id"])
        self._init_state(pid)

        time = self.now() if t is None else float(t)
        hist: list[dict] = self.data["vitals"][pid]
        prev = hist[-1] if hist else None
        prev_pos = prev["pos"] if prev else None

        # смена положения — всегда фиксируется; слишком частые точки
        # измерений (< 0.2 мин) — обновляют последнюю точку
        pos_changed = pos is not None and pos != prev_pos
        if not pos_changed and prev and time - prev["t"] < 0.2:
            if hr is not None:
                prev["hr"] = float(hr)
            if rr is not None:
                prev["rr"] = float(rr)
            return {"ok": True, "pid": p["id"]}

        point = dict(
            t=time,
            hr=float(hr) if hr is not None else (prev["hr"] if prev else None),
            rr=float(rr) if rr is not None else (prev["rr"] if prev else None),
            pos=pos if pos is not None else (prev["pos"] if prev else "back"),
        )
        hist.append(point)
        if len(hist) > HIST_CAP:
            del hist[: len(hist) - HIST_CAP]

        if pos_changed:
            self.data["posSince"][pid] = time
            if pos != "out":
                self.data["lastTurn"][pid] = time
                self.patient_event(p["id"], "turn", "Смена положения: " + POS_LABELS.get(pos, pos))
                if prev_pos == "out":
                    self.patient_event(p["id"], "pos", "Пациент вернулся в постель")
            else:
                self.patient_event(p["id"], "pos", "Пациент покинул постель")
        self._schedule_flush()
        return {"ok": True, "pid": p["id"]}

    def ack_turn(self, pid) -> dict:
        """Отметка медсестрой смены положения (кнопка на планшете)."""
        p = self.get_patient(pid)
        if not p:
            return {"error": "patient not found"}
        pid = str(p["id"])
        hist = self.data["vitals"].get(pid) or []
        cur = hist[-1]["pos"] if hist else "back"
        opts = [x for x in ("back", "left", "right") if x != cur]
        np_ = random.choice(opts)
        self.ingest(pid=p["id"], pos=np_)
        self.data["lastTurn"][pid] = self.now()
        label = POS_LABELS[np_]
        self.patient_event(p["id"], "turn", "Медсестра отметила смену положения: " + label)
        self.ward_event("info", f"Койка {p['bed']} — медсестра отметила смену положения: {label}")
        self._schedule_flush()
        return {"ok": True, "pos": np_}

    # ---------- показатели ----------
    def last_vitals(self, pid) -> dict | None:
        hist = self.data["vitals"].get(str(pid)) or []
        return hist[-1] if hist else None

    def history(self, pid) -> list[dict]:
        return self.data["vitals"].get(str(pid)) or []

    def spark(self, pid, n=42) -> list[list]:
        return [[round(x["t"], 1),
                 round(x["hr"]) if x["hr"] is not None else None,
                 round(x["rr"]) if x["rr"] is not None else None]
                for x in (self.data["vitals"].get(str(pid)) or [])[-n:]]

    # ---------- события ----------
    def patient_event(self, pid, type_, text) -> None:
        arr = self.data["patientEvents"].setdefault(str(pid), [])
        arr.append({"t": round(self.now()), "type": type_, "text": text})
        if len(arr) > PEV_CAP:
            del arr[: len(arr) - PEV_CAP]
        self._schedule_flush()

    def patient_events(self, pid) -> list[dict]:
        return list(reversed((self.data["patientEvents"].get(str(pid)) or [])[-60:]))

    def ward_event(self, level, text) -> None:
        self.data["wardEvents"].insert(0, {"t": round(self.now()), "type": "event", "level": level, "text": text})
        if len(self.data["wardEvents"]) > EVENTS_CAP:
            del self.data["wardEvents"][EVENTS_CAP:]
        self._schedule_flush()

    def ward_events(self, n=50) -> list[dict]:
        return self.data["wardEvents"][:n]

    # ---------- тревоги: время начала ----------
    def alert_since(self, alert_id, t) -> float:
        since = self.data["alertsSince"].get(alert_id)
        if since is None:
            since = t
            self.data["alertsSince"][alert_id] = t
            self._schedule_flush()
        return since

    def clear_alert(self, alert_id) -> None:
        self.data["alertsSince"].pop(alert_id, None)


# ---------- генерация демо-предыстории ----------
def gen_hr(p, t, pos, phase, phase2, hr_boost) -> float:
    v = (p["baseHr"]
         + 5 * math.sin((t + phase) / 37)
         + 3 * math.sin((t + phase2) / 13)
         + random.uniform(-2, 2)
         + hr_boost)
    if pos == "out":
        v += 12
    return max(35, min(175, v))


def gen_rr(p, t, pos, phase2, apnea) -> float:
    if apnea:
        c = math.sin(t / 4)
        if c < -0.55:
            return random.uniform(0, 2)                       # эпизод апноэ
        if c > 0.55:
            return max(20, min(34, p["baseRr"] + 10 + random.uniform(-2, 2)))
        return max(8, min(20, p["baseRr"] - 4 + random.uniform(-1, 1)))
    if pos == "out":
        return max(10, min(30, p["baseRr"] + 4 + random.uniform(-1, 1)))
    return max(6, min(30, p["baseRr"] + 2 * math.sin((t + phase2) / 41) + random.uniform(-1.5, 1.5)))


def seed_demo_history(store: Store, p: dict, phase: float, phase2: float,
                      hr_boost=0.0, apnea=False) -> None:
    """4 часа измерений + повороты, чтобы графики были заполнены сразу."""
    t0 = store.now()
    start = t0 - 240
    pos = random.choice(["back", "left", "right"])
    t = start
    next_turn = start + random.uniform(0.5, 1.1) * p["turnEvery"]
    pid = str(p["id"])
    store.data["vitals"][pid] = []
    while t <= t0:
        if t >= next_turn:
            pos = random.choice([x for x in ("back", "left", "right") if x != pos])
            store.data["posSince"][pid] = t
            store.data["lastTurn"][pid] = t
            arr = store.data["patientEvents"].setdefault(pid, [])
            arr.append({"t": round(t), "type": "turn", "text": "Смена положения: " + POS_LABELS[pos]})
            next_turn = t + p["turnEvery"] * random.uniform(0.7, 1.3)
        store.ingest(pid=p["id"], t=t,
                     hr=gen_hr(p, t, pos, phase, phase2, hr_boost),
                     rr=gen_rr(p, t, pos, phase2, apnea))
        t += 1
    store.data["posSince"][pid] = store.data["lastTurn"][pid]
