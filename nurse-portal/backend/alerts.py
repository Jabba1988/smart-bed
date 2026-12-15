# ============================================================
# «Умный матрас» — движок тревог
# Пороги как у мониторов пациента; уровни: crit / warn.
# Работает одинаково для демо и для данных реальных матрасов.
# ============================================================
from __future__ import annotations


def compute_alerts(store, t: float) -> list[dict]:
    active: list[dict] = []
    seen: set[str] = set()

    def add(p, kind, level, text):
        alert_id = f"{kind}_{p['id']}"
        seen.add(alert_id)
        since = store.alert_since(alert_id, t)
        active.append({"id": alert_id, "pid": p["id"], "bed": p["bed"],
                       "level": level, "text": text, "since": since})
        if alert_id not in store.alert_was_active:  # событие — только при появлении
            store.ward_event(level, f"Койка {p['bed']} — {text}")

    for p in store.list_patients():
        v = store.last_vitals(p["id"])
        if not v:
            continue  # нет данных с матраса — нечего оценивать
        hr, rr = v.get("hr"), v.get("rr")

        if hr is not None:
            if hr > 110:
                add(p, "hr_high", "crit", f"тахикардия — ЧСС {round(hr)}")
            if hr < 50:
                add(p, "hr_low", "crit", f"брадикардия — ЧСС {round(hr)}")
        if rr is not None:
            if rr > 24:
                add(p, "rr_high", "crit", f"тахипноэ — ЧД {round(rr)}")
            if rr < 8:
                add(p, "rr_low", "crit", f"угнетение дыхания (апноэ) — ЧД {round(rr)}")

        pos_since = store.data["posSince"].get(str(p["id"]))
        last_turn = store.data["lastTurn"].get(str(p["id"]))
        if v["pos"] == "out":
            if pos_since is not None and t - pos_since > 1:
                add(p, "out", "crit", "пациент покинул постель")
        elif v["pos"] == "sitting" and pos_since is not None and t - pos_since > 15:
            add(p, "sit", "warn", "пациент долго сидит")
        if last_turn is not None and t - last_turn > store.turn_limit:
            hours = store.turn_limit // 60
            add(p, "turn", "warn", f"нет смены положения более {hours} ч")

    # снявшиеся тревоги забываем (для «с» при повторном появлении)
    for alert_id in list(store.alert_was_active):
        if alert_id not in seen:
            store.alert_was_active.discard(alert_id)
            store.clear_alert(alert_id)
    store.alert_was_active = seen
    return active
