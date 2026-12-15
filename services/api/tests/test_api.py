"""
API tests.

These exercise the endpoints the frontend depends on, and pin down the two
behaviours that make the backend worth having at all: decisions are computed
live against current capability, and changing capability re-routes the
corridor.

Run:  python3 -m pytest services/api/tests -q
"""

import os
import sys
import tempfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

# Use a throwaway database so tests never touch the demo one.
_TMP = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TMP.close()
os.environ["GH60_DB"] = _TMP.name

from fastapi.testclient import TestClient  # noqa: E402

from services.api import db  # noqa: E402
from services.api.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    db.init_db(force=True)
    with TestClient(app) as c:
        yield c
    Path(_TMP.name).unlink(missing_ok=True)


# --- reference --------------------------------------------------------------

def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["facilities"] == 13


def test_facilities_carry_provenance(client):
    body = client.get("/api/facilities").json()
    assert "illustrative" in body["provenance_warning"]
    for f in body["facilities"]:
        assert f["provenance"]["capability_values"] == "illustrative"
        assert f["freshness"] in ("fresh", "ageing", "stale", "unknown")


def test_staleness_view_classifies_correctly(client):
    byid = {f["id"]: f for f in client.get("/api/facilities").json()["facilities"]}
    assert byid["kgh-vsp"]["freshness"] == "fresh"      # 19 days
    assert byid["dhh-vzm"]["freshness"] == "ageing"     # 62 days
    assert byid["chc-ran"]["freshness"] == "stale"      # 203 days


def test_constants_are_served_not_hardcoded(client):
    c = client.get("/api/constants").json()
    assert c["golden_hour_min"] == 60.0
    assert c["ambulance_bases_km"] == [3, 32, 66, 92, 110]


# --- decisions --------------------------------------------------------------

def test_decision_ranks_and_recommends(client):
    d = client.get("/api/incidents/INC-001/decision").json()
    assert len(d["candidates"]) == 13
    mins = [c["expected_definitive_min"] for c in d["candidates"]]
    assert mins == sorted(mins), "candidates must be sorted by definitive time"
    assert d["recommendation"]["expected_definitive_min"] <= \
        d["baseline"]["expected_definitive_min"]


def test_decision_includes_missing_capabilities(client):
    """A dispatcher needs to see WHICH capability is missing, not a score."""
    d = client.post("/api/decide", json={
        "corridor_km": 48, "hour": 2,
        "profile": "head_injury_altered_consciousness"}).json()
    worst = d["candidates"][-1]
    assert worst["capability_match"] < 1.0
    assert len(worst["missing"]) > 0


def test_timeline_present_on_both_sides(client):
    d = client.get("/api/incidents/INC-002/decision").json()
    for side in ("baseline", "recommendation"):
        keys = [s["key"] for s in d[side]["timeline"]]
        assert keys[:3] == ["dispatch", "response", "scene"]


def test_adhoc_decide_rejects_unknown_profile(client):
    r = client.post("/api/decide", json={
        "corridor_km": 50, "hour": 12, "profile": "broken_vibes"})
    assert r.status_code == 422


def test_adhoc_decide_rejects_off_corridor_km(client):
    r = client.post("/api/decide", json={
        "corridor_km": 400, "hour": 12, "profile": "polytrauma_unstable"})
    assert r.status_code == 422


def test_rain_degrades_the_same_incident(client):
    base = {"corridor_km": 58, "hour": 2,
            "profile": "head_injury_altered_consciousness"}
    dry = client.post("/api/decide", json={**base, "rain": False}).json()
    wet = client.post("/api/decide", json={**base, "rain": True}).json()
    assert (wet["recommendation"]["expected_definitive_min"]
            > dry["recommendation"]["expected_definitive_min"])


def test_stable_injury_is_not_escalated(client):
    d = client.post("/api/decide", json={
        "corridor_km": 41, "hour": 12, "profile": "isolated_limb_stable"}).json()
    rec = d["recommendation"]
    nearest_adequate = min(
        (c for c in d["candidates"] if c["capability_match"] >= 0.6),
        key=lambda c: c["arrival_min"])
    assert rec["facility_id"] == nearest_adequate["facility_id"]


# --- capability is a parameter, not a constant ------------------------------

def test_patching_capability_degrades_the_decision(client):
    """The claim the backend exists to demonstrate.

    Switch off the CT scanner at Nellimarla and the corridor re-decides
    against current state, not against a precomputed answer.
    """
    probe = {"corridor_km": 58, "hour": 2,
             "profile": "head_injury_altered_consciousness"}
    before = client.post("/api/decide", json=probe).json()
    assert before["recommendation"]["facility_id"] == "mims-nlm"
    assert before["recommendation"]["capability_match"] == 1.0

    r = client.patch("/api/facilities/mims-nlm/capability",
                     json={"ct": False, "reason": "scanner awaiting a part"})
    assert r.status_code == 200
    assert r.json()["incidents_rerouted"] > 0

    after = client.post("/api/decide", json=probe).json()
    rec = after["recommendation"]
    assert rec["capability_match"] < 1.0
    assert "ct" in rec["missing"]
    assert rec["p_transfer"] > before["recommendation"]["p_transfer"]
    assert (rec["expected_definitive_min"]
            > before["recommendation"]["expected_definitive_min"])

    client.post("/api/reset")


def test_proximity_can_outweigh_partial_capability(client):
    """A close facility missing one capability can still beat a complete one
    45 km away. The model must not naively send everyone to the largest
    hospital - that behaviour is what gets a system switched off in week one.
    """
    probe = {"corridor_km": 58, "hour": 2,
             "profile": "head_injury_altered_consciousness"}
    client.patch("/api/facilities/mims-nlm/capability", json={"ct": False})
    rec = client.post("/api/decide", json=probe).json()["recommendation"]
    assert rec["facility_id"] == "mims-nlm"
    client.post("/api/reset")


def test_stripping_a_facility_entirely_does_reroute(client):
    """Remove enough capability and the corridor genuinely sends people
    elsewhere."""
    probe = {"corridor_km": 58, "hour": 2,
             "profile": "head_injury_altered_consciousness"}
    client.patch("/api/facilities/mims-nlm/capability",
                 json={"ct": False, "neurosurgery": False,
                       "icu_ventilated": 0, "blood_bank": False})
    after = client.post("/api/decide", json=probe).json()
    assert after["recommendation"]["facility_id"] != "mims-nlm"
    client.post("/api/reset")


def test_capability_changes_are_audited(client):
    client.patch("/api/facilities/rims-skl/capability",
                 json={"neurosurgery": False, "reason": "surgeon on leave",
                       "changed_by": "test"})
    f = client.get("/api/facilities/rims-skl").json()
    assert f["changes"][0]["field"] == "neurosurgery"
    assert f["changes"][0]["reason"] == "surgeon on leave"
    assert f["changes"][0]["changed_by"] == "test"
    client.post("/api/reset")


def test_patch_rejects_unknown_field(client):
    r = client.patch("/api/facilities/rims-skl/capability", json={})
    assert r.status_code == 400


def test_patch_unknown_facility_is_404(client):
    r = client.patch("/api/facilities/nope/capability", json={"ct": False})
    assert r.status_code == 404


# --- analysis ---------------------------------------------------------------

def test_impact_reproduces_the_headline(client):
    i = client.get("/api/impact").json()
    assert i["n_severe"] == 50
    assert i["ghcr_baseline_pct"] == 26.0
    assert i["ghcr_gh60_pct"] == 84.0
    assert i["agreement_pct"] == 20.0
    assert i["severe_to_chc_baseline"] == 33
    assert i["mean_time_saved_min"] == 43.1


def test_impact_severe_load_and_agreement_count(client):
    i = client.get("/api/impact").json()
    assert sum(i["severe_load_baseline"].values()) == i["n_severe"]
    assert sum(i["severe_load_gh60"].values()) == i["n_severe"]
    assert i["severe_load_gh60"]["King George Hospital, Visakhapatnam"] == 1
    assert i["agreement_n"] == 10
    assert sum(1 for r in i["rows"] if r["severe"]) == i["n_severe"]


def test_impact_carries_the_caveat(client):
    assert "52%" in client.get("/api/impact").json()["caveat"]


def test_coverage_clear_is_complete_and_rain_is_not(client):
    clear = client.get("/api/coverage?condition=clear").json()
    rain = client.get("/api/coverage?condition=rain").json()
    assert clear["uncovered_km"] == 0
    assert rain["uncovered_km"] == 33
    assert rain["uncovered_span"] == [34, 85]
    # 33 km in two stretches, not one: km 55-73 is covered even in rain
    assert rain["uncovered_runs"] == [[34, 54], [74, 85]]
    assert sum(b - a + 1 for a, b in rain["uncovered_runs"]) == rain["uncovered_km"]
    assert clear["uncovered_runs"] == []


def test_coverage_one_facility_holds_the_middle(client):
    """With MIMS Nellimarla's CT out of service the two rain gaps merge into
    one, and clear weather, fully covered as seeded, opens a 40 km gap.
    A what-if: nothing is stored."""
    rain = client.get("/api/coverage?condition=rain&disable=mims-nlm:ct").json()
    clear = client.get("/api/coverage?condition=clear&disable=mims-nlm:ct").json()
    assert rain["disabled"] == "mims-nlm:ct"
    assert rain["uncovered_km"] == 52 and rain["uncovered_runs"] == [[34, 85]]
    assert clear["uncovered_km"] == 40 and clear["uncovered_runs"] == [[40, 79]]
    # RIMS Srikakulam plays the same role at the north end
    rain = client.get("/api/coverage?condition=rain&disable=rims-skl:ct").json()
    clear = client.get("/api/coverage?condition=clear&disable=rims-skl:ct").json()
    assert rain["uncovered_km"] == 64 and rain["uncovered_runs"] == [[0, 1], [5, 54], [74, 85]]
    assert clear["uncovered_km"] == 22 and clear["uncovered_runs"] == [[9, 30]]
    # the seeded state is untouched
    assert client.get("/api/coverage?condition=rain").json()["uncovered_runs"] == [[34, 54], [74, 85]]
    assert client.get("/api/facilities/mims-nlm").json()["capability"]["ct"] is True
    assert client.get("/api/coverage?disable=nowhere:ct").status_code == 404
    assert client.get("/api/coverage?disable=mims-nlm:wings").status_code == 400


def test_sensitivity_never_shows_84_without_52(client):
    s = client.get("/api/sensitivity").json()
    at30 = next(r for r in s["sensitivity"] if r["capability_error_rate"] == 0.3)
    assert at30["ghcr_pct"] == 52.0
    assert "52%" in s["note"]


def test_console_offline_snapshot_is_current(client):
    """The console's offline fallback must be what the API serves when seeded.
    If this fails: python3 tools/build_console_snapshot.py"""
    import json
    from tools.build_console_snapshot import OUT, build
    client.post("/api/reset")
    assert build(client) == json.loads(OUT.read_text())


def test_prearrival_states_it_is_not_a_diagnosis(client):
    p = client.get("/api/prearrival/INC-002").json()
    assert "not a diagnosis" in p["caveat"]
    assert p["eta_min"] > 0
    assert p["required_capability"]
