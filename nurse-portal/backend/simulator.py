# ============================================================
# «Умный матрас» — демо-симулятор (только при DEMO_MODE=true)
# Генерирует физиологию шести виртуальных пациентов и питает
# общий конвейер store.ingest(), как это делали бы реальные матрасы.
# ============================================================
from __future__ import annotations

import random

from .store import gen_hr, gen_rr, seed_demo_history

SCENARIOS = {
    "normal":  dict(title="Обычный режим", patient=None),
    "apnea":   dict(title="Апноэ — койка 3", patient=3),
    "tachy":   dict(title="Тахикардия — койка 5", patient=5),
    "no_turn": dict(title="Риск пролежней — койка 2", patient=2),
    "exit":    dict(title="Пациент покинул постель — койка 4", patient=4),
}

SPEEDS = (1, 60, 300)


class Simulator:
    """Такт симуляции вызывается раз в секунду из фонового задания."""

    def __init__(self, store, speed: int = 60):
        self.store = store
        self.speed = speed
        self.scenario = "normal"
        # параметры пациентов (модификаторы сценариев)
        self.mod = {p["id"]: dict(phase=random.uniform(0, 6.28),
                                  phase2=random.uniform(0, 6.28),
                                  hr_boost=0.0, apnea=False,
                                  frozen=False, exited=False,
                                  exit_at=None, next_turn_at=None)
                    for p in store.list_patients()}
        self._t0 = 8 * 60  # время отделения: 08:00
        for p in store.list_patients():
            m = self.mod[p["id"]]
            m["next_turn_at"] = self._t0 + random.uniform(0.4, 1.2) * p["turnEvery"]
            seed_demo_history(store, p, m["phase"], m["phase2"])
        store.alert_was_active = set()

    # ---------- часы демо ----------
    @property
    def t(self) -> float:
        return self._t0

    def tick(self) -> None:
        """Один такт: 1 реальная секунда → speed минут отделения."""
        dt = self.speed / 60
        self._t0 += dt
        t = self._t0
        store = self.store

        for p in store.list_patients():
            m = self.mod.get(p["id"])
            if not m:
                m = self.mod[p["id"]] = dict(phase=random.uniform(0, 6.28),
                                             phase2=random.uniform(0, 6.28), hr_boost=0.0,
                                             apnea=False, frozen=False, exited=False,
                                             exit_at=None, next_turn_at=t + random.uniform(0.5, 1.2) * p["turnEvery"])
            # прогресс сценариев
            if self.scenario == "tachy" and p["id"] == SCENARIOS["tachy"]["patient"]:
                m["hr_boost"] = min(m["hr_boost"] + 4 * dt, 58)
            if self.scenario == "apnea" and p["id"] == SCENARIOS["apnea"]["patient"]:
                m["hr_boost"] = min(m["hr_boost"] + 1.5 * dt, 22)
            if (self.scenario == "exit" and p["id"] == SCENARIOS["exit"]["patient"]
                    and not m["exited"] and m["exit_at"] is not None and t >= m["exit_at"]):
                m["exited"] = True
                store.ingest(pid=p["id"], pos="out")
                store.ward_event("info", f"Койка {p['bed']} — регистрация движения: пациент встал")

            last = store.last_vitals(p["id"])
            cur_pos = last["pos"] if last else "back"

            # естественные повороты (если пациент не «заморожен» сценарием)
            if not m["frozen"] and cur_pos != "out" and t >= m["next_turn_at"]:
                np_ = random.choice([x for x in ("back", "left", "right", "sitting") if x != cur_pos])
                if np_ == "sitting" and random.random() < 0.6:
                    np_ = "back"
                store.ingest(pid=p["id"], pos=np_)
                m["next_turn_at"] = t + random.uniform(0.7, 1.3) * p["turnEvery"]

            pos = store.last_vitals(p["id"])
            pos = pos["pos"] if pos else "back"
            store.ingest(pid=p["id"],
                         hr=gen_hr(p, t, pos, m["phase"], m["phase2"], m["hr_boost"]),
                         rr=gen_rr(p, t, pos, m["phase2"], m["apnea"]))

    # ---------- сценарии ----------
    def clear_modifiers(self) -> None:
        store = self.store
        t = self._t0
        for p in store.list_patients():
            m = self.mod[p["id"]]
            m.update(hr_boost=0.0, apnea=False, frozen=False, exited=False, exit_at=None)
            last = store.last_vitals(p["id"])
            if last and last["pos"] == "out":
                store.ingest(pid=p["id"], pos="back")
                m["next_turn_at"] = t + random.uniform(0.5, 1.2) * p["turnEvery"]
        store.data["alertsSince"].clear()
        store.alert_was_active = set()

    def apply_scenario(self, name: str) -> dict:
        if name not in SCENARIOS:
            return {"error": "unknown scenario"}
        self.clear_modifiers()
        self.scenario = name
        patient_id = SCENARIOS[name]["patient"]
        p = next((x for x in self.store.list_patients() if x["id"] == patient_id), None)
        if p:
            m = self.mod[p["id"]]
            if name == "apnea":
                m["apnea"] = True
            elif name == "no_turn":
                m["frozen"] = True
                self.store.data["lastTurn"][str(p["id"])] = self._t0 - 110
            elif name == "exit":
                m["exit_at"] = self._t0 + 2
        self.store.ward_event("info", f"Запущен демо-сценарий: {SCENARIOS[name]['title']}")
        return {"ok": True}

    def set_speed(self, speed: int) -> dict:
        if int(speed) in SPEEDS:
            self.speed = int(speed)
        return {"speed": self.speed}

    def reset(self) -> None:
        """Новая генерация: время 08:00, свежая предыстория."""
        store = self.store
        t0 = 8 * 60
        store.data["vitals"].clear()
        store.data["patientEvents"].clear()
        store.data["posSince"].clear()
        store.data["lastTurn"].clear()
        store.data["alertsSince"].clear()
        store.data["wardEvents"].clear()
        store.alert_was_active = set()
        self.scenario = "normal"
        self._t0 = t0
        for p in store.list_patients():
            m = self.mod.get(p["id"]) or dict(hr_boost=0.0, apnea=False, frozen=False, exited=False, exit_at=None)
            m.update(hr_boost=0.0, apnea=False, frozen=False, exited=False, exit_at=None,
                     phase=random.uniform(0, 6.28), phase2=random.uniform(0, 6.28))
            m["next_turn_at"] = t0 + random.uniform(0.4, 1.2) * p["turnEvery"]
            seed_demo_history(store, p, m["phase"], m["phase2"])
            self.mod[p["id"]] = m
        store.ward_event("info", "Демо-данные сгенерированы заново")
