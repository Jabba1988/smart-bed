# ============================================================
# «Умный матрас» — портал медсестры. Бэкенд на FastAPI.
#
# Режимы:
#   DEMO_MODE=true  (по умолчанию) — встроенный симулятор для презентаций;
#   DEMO_MODE=false — продакшн: данные приходят с реальных матрасов
#                    через POST /api/ingest (HTTP-конвейер шлюза).
#
# Фронтенд (public/) и API-контракт полностью совместимы с
# исходной Node-версией.
# ============================================================
from __future__ import annotations

import asyncio
import contextlib
import datetime as dt
import json
import time
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from .alerts import compute_alerts
from .config import cfg
from .simulator import SCENARIOS, Simulator
from .store import POS_LABELS, Store

PUBLIC_DIR = Path(__file__).resolve().parent.parent / "public"


# ---------- часы отделения ----------
class WallClock:
    """Продакшн-часы: минуты суток по реальному времени (не сдвигаются)."""

    def __call__(self) -> float:
        now = dt.datetime.now()
        return now.hour * 60 + now.minute + now.second / 60


class DemoClock:
    """Демо-часы: время двигает симулятор (t — его собственный счётчик)."""

    def __init__(self):
        self.sim: Simulator | None = None

    def __call__(self) -> float:
        return self.sim.t if self.sim else 8 * 60


demo_clock = DemoClock()
clock = demo_clock if cfg.DEMO_MODE else WallClock()
store = Store(cfg.DATA_DIR, clock, turn_limit=cfg.TURN_LIMIT)
sim: Simulator | None = None
if cfg.DEMO_MODE:
    sim = Simulator(store, speed=cfg.DEMO_SPEED)
    demo_clock.sim = sim


# ---------- приложение ----------
app = FastAPI(title="Умный матрас — портал медсестры", version="1.0.0")


# ---------- снимок отделения (общий для SSE и /api/snapshot) ----------
def snapshot() -> dict:
    if sim:
        t, speed, scenario = sim.t, sim.speed, sim.scenario
    else:
        t, speed, scenario = clock(), 1, "normal"

    alerts = compute_alerts(store, t)

    patients = []
    for p in store.list_patients():
        v = store.last_vitals(p["id"]) or {}
        patients.append({
            "id": p["id"], "bed": p["bed"], "ward": p["ward"],
            "name": p["name"], "age": p["age"], "diagnosis": p["diagnosis"],
            "hr": round(v.get("hr") or 0),
            "rr": round(v.get("rr") or 0),
            "pos": v.get("pos") or "back",
            "posLabel": POS_LABELS.get(v.get("pos") or "back", "—"),
            "posSince": round(store.data["posSince"].get(str(p["id"]), t), 1),
            "lastTurn": round(store.data["lastTurn"].get(str(p["id"]), t), 1),
            "spark": store.spark(p["id"]),
        })

    return {
        "t": round(t, 1), "speed": speed, "scenario": scenario,
        "patients": patients, "alerts": alerts,
        "events": store.ward_events(),
        "demoMode": bool(sim),
    }


@app.on_event("startup")
async def _startup() -> None:
    app.state.clients: set[asyncio.Queue] = set()
    if sim:
        # фоновый такт симуляции: 1 раз в секунду
        async def ticker():
            while True:
                await asyncio.sleep(1)
                with store.lock:
                    sim.tick()
                await broadcast()
        app.state.ticker_task = asyncio.create_task(ticker())
    # периодическое сохранение хранилища
    async def flusher():
        while True:
            await asyncio.sleep(5)
            with store.lock:
                store.flush()
    app.state.flusher_task = asyncio.create_task(flusher())


@app.on_event("shutdown")
async def _shutdown() -> None:
    for task_name in ("ticker_task", "flusher_task"):
        task = getattr(app.state, task_name, None)
        if task:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
    with store.lock:
        store.flush()


# ---------- SSE ----------
async def broadcast() -> None:
    payload = "data: " + json.dumps(snapshot(), ensure_ascii=False) + "\n\n"
    dead = []
    for q in app.state.clients:
        try:
            q.put_nowait(payload)
        except asyncio.QueueFull:
            dead.append(q)
    for q in dead:
        app.state.clients.discard(q)


@app.get("/api/stream")
async def stream() -> StreamingResponse:
    q: asyncio.Queue = asyncio.Queue(maxsize=4)
    app.state.clients.add(q)

    async def gen():
        try:
            q.put_nowait("data: " + json.dumps(snapshot(), ensure_ascii=False) + "\n\n")
            while True:
                item = await q.get()
                yield item
        except asyncio.CancelledError:
            pass
        finally:
            app.state.clients.discard(q)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"})


# ---------- REST API (контракт совместим с фронтендом) ----------
@app.get("/api/snapshot")
async def api_snapshot() -> dict:
    with store.lock:
        return snapshot()


@app.get("/api/patient/{pid}")
async def api_patient(pid: int) -> dict:
    with store.lock:
        p = store.get_patient(pid)
        if not p:
            raise HTTPException(404, "patient not found")
        t = sim.t if sim else clock()
        v = store.last_vitals(pid) or {}
        return {
            "id": p["id"], "bed": p["bed"], "ward": p["ward"], "name": p["name"],
            "age": p["age"], "diagnosis": p["diagnosis"],
            "hr": round(v.get("hr") or 0), "rr": round(v.get("rr") or 0),
            "pos": v.get("pos") or "back",
            "posLabel": POS_LABELS.get(v.get("pos") or "back", "—"),
            "posSince": store.data["posSince"].get(str(pid), t),
            "lastTurn": store.data["lastTurn"].get(str(pid), t),
            "t": t,
            "hist": [{"t": round(x["t"], 1), "hr": x["hr"], "rr": x["rr"], "pos": x["pos"]}
                     for x in store.history(pid)],
            "events": store.patient_events(pid),
            "alerts": [a for a in compute_alerts(store, t) if a["pid"] == pid],
        }


@app.get("/api/scenarios")
async def api_scenarios() -> list[dict]:
    return [{"id": k, "title": v["title"]} for k, v in SCENARIOS.items()]


@app.post("/api/scenario")
async def api_scenario(body: dict) -> dict:
    if not sim:
        raise HTTPException(400, "demo mode is off")
    with store.lock:
        res = sim.apply_scenario(body.get("name", "normal"))
    await broadcast()
    return res


@app.post("/api/speed")
async def api_speed(body: dict) -> dict:
    if not sim:
        raise HTTPException(400, "demo mode is off")
    with store.lock:
        res = sim.set_speed(int(body.get("speed", 1)))
    return res


@app.post("/api/turn")
async def api_turn(body: dict) -> dict:
    with store.lock:
        res = store.ack_turn(body.get("pid"))
    if "error" in res:
        raise HTTPException(404, res["error"])
    await broadcast()
    return res


@app.post("/api/reset")
async def api_reset() -> dict:
    if not sim:
        raise HTTPException(400, "demo mode is off")
    with store.lock:
        sim.reset()
    await broadcast()
    return {"ok": True}


# ---------- приём данных с реальных матрасов (продакшн) ----------
@app.post("/api/ingest")
async def api_ingest(body: dict, request: Request,
                     x_device_token: str | None = Header(None)) -> dict:
    """Телеметрия матраса: {mattressId|bed|pid, hr?, rr?, pos?, t?}.

    mattressId — идентификатор матраса (привязка через /api/mattresses);
    t не задан — берётся текущее время отделения.
    """
    if cfg.INGEST_TOKEN and x_device_token != cfg.INGEST_TOKEN:
        raise HTTPException(401, "invalid device token")
    required_any = ("mattressId", "bed", "pid")
    if not any(body.get(k) is not None for k in required_any):
        raise HTTPException(422, "mattressId | bed | pid required")
    if not any(body.get(k) is not None for k in ("hr", "rr", "pos")):
        raise HTTPException(422, "at least one of hr | rr | pos required")
    with store.lock:
        res = store.ingest(
            pid=body.get("pid"), bed=body.get("bed"),
            mattress_id=body.get("mattressId"),
            t=float(body["t"]) if body.get("t") is not None else None,
            hr=float(body["hr"]) if body.get("hr") is not None else None,
            rr=float(body["rr"]) if body.get("rr") is not None else None,
            pos=body.get("pos"),
        )
    if "error" in res:
        raise HTTPException(404, res["error"])
    await broadcast()
    return res


# ---------- CRUD пациентов и привязка матрасов ----------
@app.get("/api/patients")
async def api_patients_list() -> list[dict]:
    with store.lock:
        return store.list_patients()


@app.post("/api/patients")
async def api_patients_create(body: dict) -> dict:
    for k in ("name", "age", "bed", "ward"):
        if body.get(k) is None:
            raise HTTPException(422, f"{k} required")
    with store.lock:
        p = store.create_patient(
            name=body["name"], age=body["age"],
            diagnosis=body.get("diagnosis", ""), bed=body["bed"], ward=body["ward"],
            base_hr=body.get("baseHr", 72), base_rr=body.get("baseRr", 16),
            turn_every=body.get("turnEvery", 110),
        )
        if sim:
            from .store import seed_demo_history
            import random as _r
            m = sim.mod.setdefault(p["id"], dict(
                phase=_r.uniform(0, 6.28), phase2=_r.uniform(0, 6.28), hr_boost=0.0,
                apnea=False, frozen=False, exited=False, exit_at=None,
                next_turn_at=sim.t + _r.uniform(0.5, 1.2) * p["turnEvery"]))
            seed_demo_history(store, p, m["phase"], m["phase2"])
    await broadcast()
    return p


@app.patch("/api/patients/{pid}")
async def api_patients_update(pid: int, body: dict) -> dict:
    with store.lock:
        p = store.update_patient(pid, body)
    if not p:
        raise HTTPException(404, "patient not found")
    await broadcast()
    return p


@app.delete("/api/patients/{pid}")
async def api_patients_delete(pid: int) -> dict:
    with store.lock:
        p = store.delete_patient(pid)
        if sim:
            sim.mod.pop(pid, None)
    if not p:
        raise HTTPException(404, "patient not found")
    await broadcast()
    return {"ok": True, "deleted": p["name"]}


@app.get("/api/mattresses")
async def api_mattresses() -> dict:
    with store.lock:
        return dict(store.data["mattresses"])


@app.post("/api/mattresses/{mattress_id}/bind")
async def api_bind(mattress_id: str, body: dict) -> dict:
    if body.get("bed") is None:
        raise HTTPException(422, "bed required")
    with store.lock:
        store.bind_mattress(mattress_id, body["bed"])
    return {"ok": True, "mattressId": mattress_id, "bed": int(body["bed"])}


@app.get("/api/health")
async def api_health() -> dict:
    return {"ok": True, "demoMode": bool(sim), "patients": len(store.list_patients())}


# ---------- статика фронтенда (в корне: /style.css, /app.js, ...) ----------
app.mount("/", StaticFiles(directory=str(PUBLIC_DIR), html=True), name="public")
