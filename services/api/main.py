"""
GH60 decision API.

The only new component in a pilot deployment. It answers one question for the
dispatch console: where should this ambulance go?

All routing logic lives in packages/gh60_core and is imported. This file is
transport and persistence only - if you find yourself writing arithmetic here,
it belongs in the core package with a test.

Run:  uvicorn services.api.main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""

from __future__ import annotations

import json
import sys
from dataclasses import replace
from pathlib import Path
from typing import Dict, List, Literal, Optional

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from packages.gh60_core import (  # noqa: E402
    Facility, Incident, constants as C, INJURY_PROFILES,
    decide, rank, baseline_choice, gh60_choice, is_complete,
)
from services.api import db  # noqa: E402

@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    lifespan=lifespan,
    title="GH60 decision API",
    version="0.1.0",
    description=(
        "Routes road crash victims to care that can actually treat them.\n\n"
        "**Capability values served by this API are illustrative and are not "
        "verified against the Andhra Pradesh state health directory.** Every "
        "facility record carries its provenance and last-verified age."
    ),
)

app.add_middleware(
    CORSMiddleware,
    # the console on any local port (dev 5173, preview 4173, or wherever is free)
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

PROVENANCE_WARNING = (
    "Capability values are illustrative, not verified against the state directory."
)


def get_conn():
    conn = db.connect()
    try:
        yield conn
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class AdHocIncident(BaseModel):
    """A crash call that is not in the seeded set."""
    corridor_km: float = Field(..., ge=0, le=110)
    hour: int = Field(..., ge=0, le=23)
    profile: str
    rain: bool = False
    entrapment: bool = False
    stabilise_min: Optional[float] = Field(None, ge=0, le=180)
    id: str = "ad-hoc"

    @field_validator("profile")
    @classmethod
    def known_profile(cls, v: str) -> str:
        if v not in INJURY_PROFILES:
            raise ValueError(
                f"unknown injury profile {v!r}; known: {sorted(INJURY_PROFILES)}")
        return v

    def to_incident(self) -> Incident:
        return Incident.from_dict({
            "id": self.id,
            "corridor_km": self.corridor_km,
            "hour": self.hour,
            "night": self.hour >= 19 or self.hour < 6,
            "rain": self.rain,
            "entrapment": self.entrapment,
            "profile": self.profile,
            "stabilise_min": self.stabilise_min if self.stabilise_min is not None
            else (C.T_STABILISE_MIN + C.T_STABILISE_MAX) / 2,
        })


class CapabilityPatch(BaseModel):
    """Mutate a facility's capability.

    This is how 'capability is a parameter, not a constant' stops being a
    claim and becomes something a reviewer can test: switch off the CT at
    Nellimarla and re-run the corridor.
    """
    ct: Optional[bool] = None
    ct_hours: Optional[str] = None
    neurosurgery: Optional[bool] = None
    orthopaedics: Optional[bool] = None
    general_surgery: Optional[bool] = None
    blood_bank: Optional[bool] = None
    icu_ventilated: Optional[int] = Field(None, ge=0, le=500)
    burns: Optional[bool] = None
    occupancy: Optional[float] = Field(None, ge=0, le=1)
    reason: Optional[str] = None
    changed_by: str = "demo"


# ---------------------------------------------------------------------------
# Meta
# ---------------------------------------------------------------------------

@app.get("/health", tags=["meta"])
def health(conn=Depends(get_conn)):
    n = conn.execute("SELECT COUNT(*) AS n FROM facility").fetchone()["n"]
    return {"status": "ok", "facilities": n, "db": str(db.DB_PATH)}


@app.get("/api/constants", tags=["meta"])
def constants():
    """Every modelling assumption, served so the UI never hardcodes one."""
    return {
        "golden_hour_min": C.GOLDEN_HOUR_MIN,
        "t_call_to_dispatch": C.T_CALL_TO_DISPATCH,
        "t_scene_base": C.T_SCENE_BASE,
        "t_scene_entrapment": C.T_SCENE_ENTRAPMENT,
        "t_handover": C.T_HANDOVER,
        "t_stabilise_min": C.T_STABILISE_MIN,
        "t_stabilise_max": C.T_STABILISE_MAX,
        "v_highway": C.V_HIGHWAY,
        "v_feeder": C.V_FEEDER,
        "night_speed_factor": C.NIGHT_SPEED_FACTOR,
        "rain_speed_factor": C.RAIN_SPEED_FACTOR,
        "ambulance_bases_km": list(C.AMBULANCE_BASES_KM),
        "provenance_warning": PROVENANCE_WARNING,
    }


# ---------------------------------------------------------------------------
# Reference data
# ---------------------------------------------------------------------------

@app.get("/api/corridor", tags=["reference"])
def corridor(conn=Depends(get_conn)):
    c = conn.execute("SELECT * FROM corridor WHERE id = 1").fetchone()
    if c is None:
        raise HTTPException(503, "corridor not seeded")
    anchors = conn.execute(
        "SELECT name, km, lat, lon FROM corridor_anchor ORDER BY seq").fetchall()
    return {
        "name": c["name"], "state": c["state"], "length_km": c["length_km"],
        "provenance": json.loads(c["provenance"]),
        "anchors": [dict(a) for a in anchors],
    }


@app.get("/api/facilities", tags=["reference"])
def facilities(conn=Depends(get_conn)):
    rows = db.get_facilities(conn)
    stale = {r["id"]: r["freshness"] for r in
             conn.execute("SELECT id, freshness FROM v_facility_staleness")}
    for r in rows:
        r["freshness"] = stale.get(r["id"], "unknown")
    return {"provenance_warning": PROVENANCE_WARNING, "facilities": rows}


@app.get("/api/facilities/{facility_id}", tags=["reference"])
def facility(facility_id: str, conn=Depends(get_conn)):
    f = db.get_facility(conn, facility_id)
    if f is None:
        raise HTTPException(404, f"no facility {facility_id!r}")
    f["changes"] = [dict(r) for r in conn.execute(
        "SELECT field, old_value, new_value, changed_by, reason, changed_at"
        " FROM capability_change WHERE facility_id = ?"
        " ORDER BY changed_at DESC LIMIT 50", (facility_id,))]
    return f


@app.get("/api/injury-profiles", tags=["reference"])
def injury_profiles():
    return INJURY_PROFILES


@app.get("/api/incidents", tags=["reference"])
def incidents(conn=Depends(get_conn)):
    return db.get_incidents(conn)


@app.get("/api/incidents/{incident_id}", tags=["reference"])
def incident(incident_id: str, conn=Depends(get_conn)):
    i = db.get_incident(conn, incident_id)
    if i is None:
        raise HTTPException(404, f"no incident {incident_id!r}")
    return i


# ---------------------------------------------------------------------------
# The decision
# ---------------------------------------------------------------------------

@app.get("/api/incidents/{incident_id}/decision", tags=["decision"])
def incident_decision(incident_id: str, record: bool = False,
                      conn=Depends(get_conn)):
    """Rank every facility for a seeded incident, against CURRENT capability.

    Not a lookup of a precomputed answer: this runs the model now, so a
    capability change made a moment ago is reflected immediately.
    """
    raw = db.get_incident(conn, incident_id)
    if raw is None:
        raise HTTPException(404, f"no incident {incident_id!r}")

    facs = db.get_facility_models(conn)
    payload = decide(Incident.from_dict(raw), facs)
    payload["incident"] = raw
    payload["provenance_warning"] = PROVENANCE_WARNING

    if record:
        payload["decision_id"] = db.record_decision(
            conn, incident_id, payload, db.get_facilities(conn))
    return payload


@app.post("/api/decide", tags=["decision"])
def decide_adhoc(body: AdHocIncident, conn=Depends(get_conn)):
    """Decide for a crash that is not in the seeded set.

    This is the endpoint a 108 dispatch console would call.
    """
    facs = db.get_facility_models(conn)
    payload = decide(body.to_incident(), facs)
    payload["provenance_warning"] = PROVENANCE_WARNING
    return payload


@app.patch("/api/facilities/{facility_id}/capability", tags=["decision"])
def patch_capability(facility_id: str, patch: CapabilityPatch,
                     conn=Depends(get_conn)):
    """Change what a facility can do, and see the corridor re-decide.

    Returns the updated facility, the fields that changed, and the number of
    seeded incidents whose recommended destination moved as a result.
    """
    changes = {k: v for k, v in patch.model_dump(exclude_none=True).items()
               if k not in ("reason", "changed_by")}
    if not changes:
        raise HTTPException(400, "no capability fields supplied")

    before = {}
    facs = db.get_facility_models(conn)
    for raw in db.get_incidents(conn):
        inc = Incident.from_dict(raw)
        before[raw["id"]] = gh60_choice(inc, rank(inc, facs)).facility_id

    try:
        result = db.update_capability(conn, facility_id, changes,
                                      patch.changed_by, patch.reason)
    except KeyError:
        raise HTTPException(404, f"no facility {facility_id!r}")
    except ValueError as exc:
        raise HTTPException(400, str(exc))

    facs = db.get_facility_models(conn)
    moved = []
    for raw in db.get_incidents(conn):
        inc = Incident.from_dict(raw)
        now = gh60_choice(inc, rank(inc, facs)).facility_id
        if now != before[raw["id"]]:
            moved.append({"incident_id": raw["id"],
                          "from": before[raw["id"]], "to": now})

    result["incidents_rerouted"] = len(moved)
    result["moved"] = moved
    return result


@app.post("/api/reset", tags=["decision"])
def reset_demo():
    """Restore seeded capability values. Use between demo runs."""
    db.init_db(force=True)
    return {"status": "reset"}


# ---------------------------------------------------------------------------
# Analysis
# ---------------------------------------------------------------------------

# What "out of service" means for each capability in a what-if.
OUT_OF_SERVICE = {"ct": False, "neurosurgery": False, "orthopaedics": False,
                  "general_surgery": False, "blood_bank": False, "burns": False,
                  "icu_ventilated": 0}


@app.get("/api/coverage", tags=["analysis"])
def coverage(condition: Literal["clear", "rain"] = "clear",
             profile: str = "head_injury_altered_consciousness",
             hour: int = Query(2, ge=0, le=23),
             disable: Optional[str] = Query(
                 None, description="What-if, not persisted: 'facility_id:capability' "
                                   "treated as out of service, e.g. mims-nlm:ct"),
             conn=Depends(get_conn)):
    """Time to definitive care from every kilometre of the corridor.

    The honest output: in rain there is a stretch no routing policy can
    rescue. Routing is not a substitute for a trauma facility. `disable`
    shows what one failed capability costs without changing stored data.
    """
    if profile not in INJURY_PROFILES:
        raise HTTPException(400, f"unknown injury profile {profile!r}")

    facs = db.get_facility_models(conn)
    if disable is not None:
        fid, _, cap = disable.partition(":")
        if cap not in OUT_OF_SERVICE:
            raise HTTPException(400, f"unknown capability {cap!r}; one of {sorted(OUT_OF_SERVICE)}")
        if fid not in {f.id for f in facs}:
            raise HTTPException(404, f"no facility {fid!r}")
        facs = [replace(f, capability=replace(f.capability, **{cap: OUT_OF_SERVICE[cap]}))
                if f.id == fid else f for f in facs]
    length = int(conn.execute(
        "SELECT length_km FROM corridor WHERE id = 1").fetchone()["length_km"])

    rows, uncovered = [], []
    for km in range(0, length + 1):
        inc = Incident.from_dict({
            "corridor_km": km, "hour": hour,
            "night": hour >= 19 or hour < 6,
            "rain": condition == "rain", "entrapment": False,
            "profile": profile, "stabilise_min": 50.0,
        })
        best = min(rank(inc, facs), key=lambda c: c.expected_definitive_min)
        within = best.expected_definitive_min <= C.GOLDEN_HOUR_MIN
        if not within:
            uncovered.append(km)
        rows.append({
            "km": km,
            "min_to_definitive": round(best.expected_definitive_min, 1),
            "facility_id": best.facility_id,
            "within_60": within,
        })

    # contiguous uncovered stretches: the span alone hides covered km inside it
    runs: List[List[int]] = []
    for km in uncovered:
        if runs and runs[-1][1] == km - 1:
            runs[-1][1] = km
        else:
            runs.append([km, km])

    return {
        "condition": condition, "profile": profile, "hour": hour,
        "disabled": disable,
        "golden_hour_min": C.GOLDEN_HOUR_MIN,
        "uncovered_km": len(uncovered),
        "uncovered_span": [min(uncovered), max(uncovered)] if uncovered else None,
        "uncovered_runs": runs,
        "profile_rows": rows,
    }


@app.get("/api/impact", tags=["analysis"])
def impact(conn=Depends(get_conn)):
    """Both policies over the whole seeded incident set, computed live."""
    facs = db.get_facility_models(conn)
    tier = {f.id: f.tier for f in facs}

    severe, stable = [], []
    load_base: Dict[str, int] = {}
    load_gh60: Dict[str, int] = {}
    severe_load_base: Dict[str, int] = {}
    severe_load_gh60: Dict[str, int] = {}

    for raw in db.get_incidents(conn):
        inc = Incident.from_dict(raw)
        cands = rank(inc, facs)
        base = baseline_choice(inc, facs, cands)
        rec = gh60_choice(inc, cands)
        row = {
            "incident_id": raw["id"],
            "severe": bool(raw["severe"]),
            "baseline_min": round(base.expected_definitive_min, 1),
            "gh60_min": round(rec.expected_definitive_min, 1),
            "baseline_within_60": base.expected_definitive_min <= C.GOLDEN_HOUR_MIN,
            "gh60_within_60": rec.expected_definitive_min <= C.GOLDEN_HOUR_MIN,
            "agrees": base.facility_id == rec.facility_id,
            "baseline_facility": base.facility_name,
            "gh60_facility": rec.facility_name,
        }
        (severe if raw["severe"] else stable).append(row)
        load_base[base.facility_name] = load_base.get(base.facility_name, 0) + 1
        load_gh60[rec.facility_name] = load_gh60.get(rec.facility_name, 0) + 1
        if raw["severe"]:
            severe_load_base[base.facility_name] = severe_load_base.get(base.facility_name, 0) + 1
            severe_load_gh60[rec.facility_name] = severe_load_gh60.get(rec.facility_name, 0) + 1

    def pct(rows, key):
        return round(100.0 * sum(1 for r in rows if r[key]) / len(rows), 1) if rows else 0.0

    def avg(rows, key):
        return round(sum(r[key] for r in rows) / len(rows), 1) if rows else 0.0

    severe_raw = [r for r in db.get_incidents(conn) if r["severe"]]
    to_chc_base = sum(
        1 for raw, row in zip(severe_raw, severe)
        if tier[next(f.id for f in facs if f.name == row["baseline_facility"])]
        in ("chc", "phc"))

    return {
        "n_incidents": len(severe) + len(stable),
        "n_severe": len(severe),
        "n_stable": len(stable),
        "ghcr_baseline_pct": pct(severe, "baseline_within_60"),
        "ghcr_gh60_pct": pct(severe, "gh60_within_60"),
        "mean_definitive_baseline_min": avg(severe, "baseline_min"),
        "mean_definitive_gh60_min": avg(severe, "gh60_min"),
        # the two means as shown, subtracted: the same figure tools/build_fixtures.py puts in the deck
        "mean_time_saved_min": round(avg(severe, "baseline_min") - avg(severe, "gh60_min"), 1),
        "agreement_pct": pct(severe, "agrees"),
        "agreement_n": sum(1 for r in severe if r["agrees"]),
        "severe_to_chc_baseline": to_chc_base,
        "load_baseline": dict(sorted(load_base.items(), key=lambda kv: -kv[1])),
        "load_gh60": dict(sorted(load_gh60.items(), key=lambda kv: -kv[1])),
        "severe_load_baseline": dict(sorted(severe_load_base.items(), key=lambda kv: -kv[1])),
        "severe_load_gh60": dict(sorted(severe_load_gh60.items(), key=lambda kv: -kv[1])),
        "rows": severe + stable,
        "caveat": (
            "Computed against current capability values, which are "
            "illustrative. GHCR falls to 52% when 30% of capability records "
            "are stale - see /api/sensitivity."
        ),
    }


@app.get("/api/sensitivity", tags=["analysis"])
def sensitivity():
    """How far the headline falls as capability records go stale.

    Served as a first-class endpoint rather than a footnote, because this is
    the binding constraint on the whole approach.
    """
    path = ROOT / "data" / "summary.json"
    if not path.exists():
        raise HTTPException(503, "run tools/build_fixtures.py first")
    payload = json.loads(path.read_text())
    return {
        "sensitivity": payload["sensitivity"],
        "note": (
            "A state directory records what a facility is registered to do, "
            "not that the neurosurgeon is on leave. A 30% error rate is not "
            "pessimistic. Never quote 84% without 52%."
        ),
    }


@app.get("/api/prearrival/{incident_id}", tags=["decision"])
def prearrival(incident_id: str, conn=Depends(get_conn)):
    """What the receiving trauma bay is shown before the ambulance arrives."""
    raw = db.get_incident(conn, incident_id)
    if raw is None:
        raise HTTPException(404, f"no incident {incident_id!r}")

    facs = db.get_facility_models(conn)
    inc = Incident.from_dict(raw)
    payload = decide(inc, facs)
    rec = payload["recommendation"]
    fac = next(f for f in facs if f.id == rec["facility_id"])

    return {
        "incident_id": incident_id,
        "facility": {"id": fac.id, "name": fac.name},
        "eta_min": rec["arrival_min"],
        "mechanism": raw.get("vehicle"),
        "entrapment": raw["entrapment"],
        "conditions": {"hour": raw["hour"], "night": raw["night"],
                       "rain": raw["rain"]},
        "required_capability": payload["required_capability"],
        "confidence": payload["confidence"],
        "profile_label": payload["profile_label"],
        "caveat": (
            "Required capability is derived from a phone description. It is a "
            "prediction, not a diagnosis."
        ),
    }
