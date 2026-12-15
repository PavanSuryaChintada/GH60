"""
Database access for the GH60 API.

SQLite, file-backed, seeded from data/*.json. No ORM: the schema is small and
the queries are short, and a reviewer can read raw SQL faster than they can
read a model layer.
"""

from __future__ import annotations

import json
import os
import sqlite3
import sys
from pathlib import Path
from typing import Iterable, List, Optional

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from packages.gh60_core import Facility  # noqa: E402

# shortcut: on Vercel only /tmp is writable, so the DB is per instance and reseeds on a
# cold start; capability changes do not outlive it. Move to a hosted DB for a real pilot.
_DEFAULT_DB = Path("/tmp/gh60.db") if os.environ.get("VERCEL") else ROOT / "services" / "api" / "gh60.db"
DB_PATH = Path(os.environ.get("GH60_DB", _DEFAULT_DB))
SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"
DATA_DIR = ROOT / "data"

BOOL_CAPS = ("ct", "neurosurgery", "orthopaedics",
             "general_surgery", "blood_bank", "burns")
MUTABLE_FIELDS = BOOL_CAPS + ("icu_ventilated", "ct_hours", "occupancy")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _load(name: str):
    with open(DATA_DIR / name) as fh:
        return json.load(fh)


def init_db(force: bool = False) -> Path:
    """Create the schema and seed it from the committed fixtures.

    Idempotent. Safe to call on every boot.
    """
    if force and DB_PATH.exists():
        DB_PATH.unlink()

    fresh = not DB_PATH.exists()
    conn = connect()
    conn.executescript(SCHEMA_PATH.read_text())

    already = conn.execute("SELECT COUNT(*) AS n FROM facility").fetchone()["n"]
    if already and not fresh:
        conn.commit()
        conn.close()
        return DB_PATH

    corridor = _load("corridor.json")
    conn.execute(
        "INSERT OR REPLACE INTO corridor (id, name, state, length_km, provenance)"
        " VALUES (1, ?, ?, ?, ?)",
        (corridor["name"], corridor["state"], corridor["length_km"],
         json.dumps(corridor["provenance"])),
    )
    conn.executemany(
        "INSERT OR REPLACE INTO corridor_anchor (seq, name, km, lat, lon)"
        " VALUES (?, ?, ?, ?, ?)",
        [(i, a["name"], a["km"], a["lat"], a["lon"])
         for i, a in enumerate(corridor["anchors"])],
    )

    for f in _load("facilities.json"):
        cap, prov = f["capability"], f.get("provenance", {})
        conn.execute(
            """INSERT OR REPLACE INTO facility
               (id, name, tier, corridor_km, detour_km, lat, lon,
                ct, ct_hours, neurosurgery, orthopaedics, general_surgery,
                blood_bank, icu_ventilated, burns, occupancy,
                source_names, source_capability, verified_days_ago,
                provenance_note)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (f["id"], f["name"], f["tier"], f["corridor_km"], f["detour_km"],
             f["lat"], f["lon"],
             int(cap["ct"]), cap.get("ct_hours"), int(cap["neurosurgery"]),
             int(cap["orthopaedics"]), int(cap["general_surgery"]),
             int(cap["blood_bank"]), int(cap["icu_ventilated"]),
             int(cap["burns"]), f["occupancy"],
             prov.get("names", "public listing"),
             prov.get("capability_values", "illustrative"),
             prov.get("verified_days_ago"), prov.get("note")),
        )

    for key, p in _load("injury_profiles.json").items():
        conn.execute(
            "INSERT OR REPLACE INTO injury_profile"
            " (key, label, severe, confidence, required) VALUES (?,?,?,?,?)",
            (key, p["label"], int(p["severe"]), p["confidence"],
             json.dumps(p["required"])),
        )

    for i in _load("incidents.json"):
        conn.execute(
            """INSERT OR REPLACE INTO incident
               (id, corridor_km, lat, lon, hour, night, rain, vehicle,
                entrapment, profile_key, stabilise_min)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (i["id"], i["corridor_km"], i["lat"], i["lon"], i["hour"],
             int(i["night"]), int(i["rain"]), i.get("vehicle"),
             int(i["entrapment"]), i["profile"], i["stabilise_min"]),
        )

    conn.commit()
    conn.close()
    return DB_PATH


# ---------------------------------------------------------------------------
# Reads
# ---------------------------------------------------------------------------

def row_to_facility_dict(r: sqlite3.Row) -> dict:
    return {
        "id": r["id"], "name": r["name"], "tier": r["tier"],
        "corridor_km": r["corridor_km"], "detour_km": r["detour_km"],
        "lat": r["lat"], "lon": r["lon"],
        "capability": {
            "ct": bool(r["ct"]), "ct_hours": r["ct_hours"],
            "neurosurgery": bool(r["neurosurgery"]),
            "orthopaedics": bool(r["orthopaedics"]),
            "general_surgery": bool(r["general_surgery"]),
            "blood_bank": bool(r["blood_bank"]),
            "icu_ventilated": r["icu_ventilated"],
            "burns": bool(r["burns"]),
        },
        "occupancy": r["occupancy"],
        "provenance": {
            "names": r["source_names"],
            "capability_values": r["source_capability"],
            "verified_days_ago": r["verified_days_ago"],
            "note": r["provenance_note"],
        },
        "updated_at": r["updated_at"],
    }


def get_facilities(conn: sqlite3.Connection) -> List[dict]:
    rows = conn.execute("SELECT * FROM facility ORDER BY corridor_km").fetchall()
    return [row_to_facility_dict(r) for r in rows]


def get_facility_models(conn: sqlite3.Connection) -> List[Facility]:
    return [Facility.from_dict(d) for d in get_facilities(conn)]


def get_facility(conn: sqlite3.Connection, fid: str) -> Optional[dict]:
    r = conn.execute("SELECT * FROM facility WHERE id = ?", (fid,)).fetchone()
    return row_to_facility_dict(r) if r else None


def get_incident(conn: sqlite3.Connection, iid: str) -> Optional[dict]:
    r = conn.execute("SELECT * FROM incident WHERE id = ?", (iid,)).fetchone()
    if not r:
        return None
    p = conn.execute("SELECT * FROM injury_profile WHERE key = ?",
                     (r["profile_key"],)).fetchone()
    return {
        "id": r["id"], "corridor_km": r["corridor_km"],
        "lat": r["lat"], "lon": r["lon"], "hour": r["hour"],
        "night": bool(r["night"]), "rain": bool(r["rain"]),
        "vehicle": r["vehicle"], "entrapment": bool(r["entrapment"]),
        "profile": r["profile_key"],
        "profile_label": p["label"] if p else r["profile_key"],
        "severe": bool(p["severe"]) if p else True,
        "confidence": p["confidence"] if p else None,
        "stabilise_min": r["stabilise_min"],
    }


def get_incidents(conn: sqlite3.Connection) -> List[dict]:
    rows = conn.execute("SELECT id FROM incident ORDER BY id").fetchall()
    return [get_incident(conn, r["id"]) for r in rows]


# ---------------------------------------------------------------------------
# Writes
# ---------------------------------------------------------------------------

def update_capability(conn: sqlite3.Connection, fid: str, changes: dict,
                      changed_by: str = "demo",
                      reason: Optional[str] = None) -> dict:
    """Mutate a facility's capability and record every field change.

    Capability is a parameter, not a constant. This endpoint is how that claim
    is demonstrated: switch off a CT scanner and every routing decision on the
    corridor changes.
    """
    current = conn.execute("SELECT * FROM facility WHERE id = ?",
                           (fid,)).fetchone()
    if current is None:
        raise KeyError(fid)

    applied = {}
    for field, value in changes.items():
        if field not in MUTABLE_FIELDS:
            raise ValueError(
                f"field {field!r} is not mutable; allowed: {sorted(MUTABLE_FIELDS)}")
        old = current[field]
        new = int(value) if field in BOOL_CAPS else value
        if old == new:
            continue
        conn.execute(
            f"UPDATE facility SET {field} = ?,"
            f" updated_at = datetime('now') WHERE id = ?", (new, fid))
        conn.execute(
            "INSERT INTO capability_change"
            " (facility_id, field, old_value, new_value, changed_by, reason)"
            " VALUES (?,?,?,?,?,?)",
            (fid, field, str(old), str(new), changed_by, reason))
        applied[field] = {"from": old, "to": new}

    conn.commit()
    return {"facility": get_facility(conn, fid), "applied": applied}


def record_decision(conn: sqlite3.Connection, incident_id: str,
                    payload: dict, capability_snapshot: Iterable[dict]) -> int:
    rec, base = payload["recommendation"], payload["baseline"]
    cur = conn.execute(
        """INSERT INTO decision
           (incident_id, recommended_id, baseline_id, recommended_min,
            baseline_min, agrees, within_60, candidates, capability_snapshot)
           VALUES (?,?,?,?,?,?,?,?,?)""",
        (incident_id, rec["facility_id"], base["facility_id"],
         rec["expected_definitive_min"], base["expected_definitive_min"],
         int(payload["agrees_with_current_practice"]), int(rec["within_60"]),
         json.dumps(payload["candidates"]),
         json.dumps(list(capability_snapshot))),
    )
    conn.commit()
    return cur.lastrowid


def reset(conn: sqlite3.Connection) -> None:
    """Restore seeded capability values and clear the demo's own writes."""
    conn.close()
    init_db(force=True)
