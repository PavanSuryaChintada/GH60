#!/usr/bin/env python3
"""
Offline snapshot for the dispatch console.

When the API is unreachable the console serves this file and says so with an
OFFLINE banner. It holds every response the console reads, captured from the
real API running in-process against a freshly seeded database. Offline mode
therefore shows exactly what the API returns for the seeded state, and the
frontend never needs routing arithmetic of its own to fill a gap.

Run after tools/build_fixtures.py:  python3 tools/build_console_snapshot.py
A test in services/api/tests fails if this file drifts from the live API.
"""

import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "console_snapshot.json"

# The console's default call: the demo case. Must match DEMO_CALL in
# apps/console/src/api/client.ts, or the demo will not render offline.
DEMO_CALL = {"corridor_km": 48, "hour": 2,
             "profile": "head_injury_altered_consciousness",
             "rain": False, "entrapment": False}

# The Corridor screen's what-ifs. Must match WHAT_IFS in
# apps/console/src/screens/Corridor.tsx.
WHAT_IFS = ("mims-nlm:ct", "rims-skl:ct")


def decide_key(body: dict) -> str:
    """Mirrors decideKey() in apps/console/src/api/client.ts."""
    b = {k: (str(v).lower() if isinstance(v, bool) else v) for k, v in body.items()}
    return (f"POST /api/decide?corridor_km={b['corridor_km']}&hour={b['hour']}"
            f"&profile={b['profile']}&rain={b['rain']}&entrapment={b['entrapment']}")


def _strip(obj):
    """Drop seed-time timestamps so the snapshot is deterministic."""
    if isinstance(obj, dict):
        return {k: _strip(v) for k, v in obj.items() if k != "updated_at"}
    if isinstance(obj, list):
        return [_strip(v) for v in obj]
    return obj


def build(client) -> dict:
    snap = {}

    def get(path):
        r = client.get(path)
        r.raise_for_status()
        snap["GET " + path] = _strip(r.json())
        return snap["GET " + path]

    for path in ("/api/constants", "/api/corridor", "/api/injury-profiles",
                 "/api/impact", "/api/sensitivity",
                 "/api/coverage?condition=clear", "/api/coverage?condition=rain",
                 *(f"/api/coverage?condition={c}&disable={w}"
                   for w in WHAT_IFS for c in ("clear", "rain"))):
        get(path)
    for f in get("/api/facilities")["facilities"]:
        get(f"/api/facilities/{f['id']}")
    for i in get("/api/incidents"):
        get(f"/api/incidents/{i['id']}/decision")
        get(f"/api/prearrival/{i['id']}")

    r = client.post("/api/decide", json=DEMO_CALL)
    r.raise_for_status()
    snap[decide_key(DEMO_CALL)] = _strip(r.json())
    return snap


def main() -> None:
    fd, tmp = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.environ["GH60_DB"] = tmp  # never touch the demo database
    sys.path.insert(0, str(ROOT))
    from fastapi.testclient import TestClient
    from services.api import db
    from services.api.main import app

    db.init_db(force=True)
    with TestClient(app) as client:
        snap = build(client)
    OUT.write_text(json.dumps(snap, indent=1, sort_keys=True) + "\n")
    for suffix in ("", "-wal", "-shm"):
        Path(tmp + suffix).unlink(missing_ok=True)
    print(f"wrote {OUT.relative_to(ROOT)}: {len(snap)} responses")


if __name__ == "__main__":
    main()
