#!/usr/bin/env python3
"""
GH60 fixture builder.

Generates the deterministic dataset that seeds the API database and serves as
the frontend's offline fallback.

The decision logic lives in packages/gh60_core and is imported, not copied.
The API imports the same module. There is exactly one implementation of the
model in this repository, which is why the numbers in the pitch deck, the
tests and the running system cannot drift apart.

Run:  python3 tools/build_fixtures.py
"""

import json
import os
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from packages.gh60_core import (  # noqa: E402
    Facility, Incident, constants as C,
    INJURY_PROFILES, SEVERE_PROFILES,
    haversine_km, travel_min, capability_match, is_complete,
    rank, baseline_choice, gh60_choice,
)

OUT = ROOT / "data"
OUT.mkdir(exist_ok=True)

SEED = C.SEED
random.seed(SEED)

# ---------------------------------------------------------------------------
# 1. Corridor
# ---------------------------------------------------------------------------

CORRIDOR_ANCHORS = [
    ("Srikakulam (NH-16 junction)", 18.2949, 83.8938),
    ("Etcherla",                    18.2400, 83.7800),
    ("Ranastalam",                  18.1600, 83.6400),
    ("Pydibhimavaram",              18.1300, 83.5900),
    ("Cheepurupalli",               18.0600, 83.4900),
    ("Nellimarla / Vizianagaram",   18.0100, 83.4200),
    ("Kothavalasa",                 17.9400, 83.3700),
    ("Anandapuram",                 17.9167, 83.4000),
    ("Visakhapatnam (KGH)",         17.7231, 83.3012),
]

raw = [0.0]
for i in range(1, len(CORRIDOR_ANCHORS)):
    _, la, lo = CORRIDOR_ANCHORS[i - 1]
    _, lb, lob = CORRIDOR_ANCHORS[i]
    raw.append(raw[-1] + haversine_km(la, lo, lb, lob))
SCALE = 110.0 / raw[-1]
CUM_KM = [round(x * SCALE, 2) for x in raw]

CORRIDOR = {
    "name": "NH-16, Srikakulam - Visakhapatnam",
    "state": "Andhra Pradesh",
    "length_km": CUM_KM[-1],
    "provenance": {
        "alignment": "illustrative",
        "note": ("Anchor points are approximate NH-16 waypoints used for demo "
                 "routing. A pilot deployment replaces these with the OSM road "
                 "graph for the district."),
    },
    "anchors": [{"name": n, "lat": la, "lon": lo, "km": CUM_KM[i]}
                for i, (n, la, lo) in enumerate(CORRIDOR_ANCHORS)],
}


def point_at_km(km):
    km = max(0.0, min(CUM_KM[-1], km))
    for i in range(1, len(CUM_KM)):
        if km <= CUM_KM[i]:
            span = CUM_KM[i] - CUM_KM[i - 1]
            t = 0.0 if span == 0 else (km - CUM_KM[i - 1]) / span
            _, la, lo = CORRIDOR_ANCHORS[i - 1]
            _, lb, lob = CORRIDOR_ANCHORS[i]
            return round(la + (lb - la) * t, 5), round(lo + (lob - lo) * t, 5)
    _, la, lo = CORRIDOR_ANCHORS[-1]
    return la, lo


# ---------------------------------------------------------------------------
# 2. Facilities
# ---------------------------------------------------------------------------
# Facility NAMES are real and publicly listed. Capability VALUES are
# ILLUSTRATIVE, constructed to reflect typical tier staffing, and are NOT
# verified against the Andhra Pradesh state health directory. Every record
# carries this provenance and the interface must display it.

def facility(fid, name, tier, km, detour_km, caps, vent_beds,
             occupancy, ct_hours=None, verified_days_ago=None):
    lat, lon = point_at_km(km)
    return {
        "id": fid, "name": name, "tier": tier,
        "corridor_km": km, "detour_km": detour_km,
        "lat": lat + (0.012 if detour_km else 0),
        "lon": lon + (0.012 if detour_km else 0),
        "capability": {
            "ct": "ct" in caps,
            "ct_hours": ct_hours or ("24x7" if "ct" in caps else None),
            "neurosurgery": "neurosurgery" in caps,
            "orthopaedics": "orthopaedics" in caps,
            "general_surgery": "general_surgery" in caps,
            "blood_bank": "blood_bank" in caps,
            "icu_ventilated": vent_beds,
            "burns": "burns" in caps,
        },
        "occupancy": occupancy,
        "provenance": {
            "names": "public listing",
            "capability_values": "illustrative",
            "verified_days_ago": verified_days_ago,
            "note": ("Capability values are illustrative, not verified against "
                     "the state directory."),
        },
    }


FULL = ["ct", "neurosurgery", "orthopaedics", "general_surgery",
        "blood_bank", "burns"]

FACILITY_DICTS = [
    facility("rims-skl", "RIMS Srikakulam", "govt_medical_college",
             3, 2, FULL, 12, 0.82, verified_days_ago=41),
    facility("ah-nsp", "Area Hospital, Narasannapeta", "area_hospital",
             4, 19, ["orthopaedics", "general_surgery", "blood_bank"],
             2, 0.70, verified_days_ago=118),
    facility("chc-etc", "CHC Etcherla", "chc", 12, 1, [], 0, 0.44,
             verified_days_ago=203),
    facility("chc-ran", "CHC Ranastalam", "chc", 32, 1, [], 0, 0.51,
             verified_days_ago=203),
    facility("esi-pyd", "ESI Hospital, Pydibhimavaram", "esi",
             41, 3, ["orthopaedics", "general_surgery"], 2, 0.62,
             verified_days_ago=77),
    facility("chc-chp", "CHC Cheepurupalli", "chc", 55, 2, [], 0, 0.48,
             verified_days_ago=203),
    facility("mims-nlm",
             "Maharajah's Institute of Medical Sciences, Nellimarla",
             "private_medical_college", 62, 9,
             ["ct", "neurosurgery", "orthopaedics", "general_surgery",
              "blood_bank"], 8, 0.75, verified_days_ago=33),
    facility("dhh-vzm", "District Headquarters Hospital, Vizianagaram",
             "district_hq", 66, 14,
             ["ct", "orthopaedics", "general_surgery", "blood_bank"],
             4, 0.88, ct_hours="08:00-20:00", verified_days_ago=62),
    facility("chc-kvl", "CHC Kothavalasa", "chc", 78, 2, [], 0, 0.46,
             verified_days_ago=203),
    facility("phc-anp", "PHC Anandapuram", "phc", 92, 1, [], 0, 0.39,
             verified_days_ago=203),
    facility("7h-vsp", "Seven Hills Hospital, Visakhapatnam",
             "private_tertiary", 104, 6, FULL, 14, 0.80, verified_days_ago=26),
    facility("apollo-vsp", "Apollo Hospitals, Health City, Visakhapatnam",
             "private_tertiary", 106, 8, FULL, 16, 0.85, verified_days_ago=26),
    facility("kgh-vsp", "King George Hospital, Visakhapatnam",
             "govt_medical_college", 110, 4, FULL, 20, 0.91,
             verified_days_ago=19),
]

FACILITIES = [Facility.from_dict(d) for d in FACILITY_DICTS]
BY_ID = {f.id: f for f in FACILITIES}

# ---------------------------------------------------------------------------
# 3. Incidents
# ---------------------------------------------------------------------------
# Crashes cluster at junctions, settlement edges and service-road merges.
# These centres are spaced across the whole corridor, including both city
# approaches, so the sample is not loaded toward the thin middle.

BLACKSPOT_KM = [6, 14, 29, 38, 47, 58, 67, 79, 88, 97, 106]
VEHICLE = ["two_wheeler", "two_wheeler", "two_wheeler", "pedestrian",
           "car", "auto_rickshaw", "truck"]

profile_names = list(INJURY_PROFILES)
profile_weights = [INJURY_PROFILES[p]["share"] for p in profile_names]

INCIDENT_DICTS = []
for i in range(60):
    centre = BLACKSPOT_KM[i % len(BLACKSPOT_KM)]
    km = round(min(110.0, max(0.0, random.gauss(centre, 4.5))), 1)
    hour = random.choice([1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23])
    night = hour >= 19 or hour < 6
    rain = random.random() < 0.22
    prof = random.choices(profile_names, weights=profile_weights, k=1)[0]
    lat, lon = point_at_km(km)
    INCIDENT_DICTS.append({
        "id": f"INC-{i+1:03d}", "corridor_km": km, "lat": lat, "lon": lon,
        "hour": hour, "night": night, "rain": rain,
        "vehicle": random.choice(VEHICLE),
        "entrapment": random.random() < 0.28,
        "profile": prof,
        "profile_label": INJURY_PROFILES[prof]["label"],
        "severe": INJURY_PROFILES[prof]["severe"],
        "confidence": INJURY_PROFILES[prof]["confidence"],
        "stabilise_min": round(
            random.uniform(C.T_STABILISE_MIN, C.T_STABILISE_MAX), 1),
    })

INCIDENTS = [Incident.from_dict(d) for d in INCIDENT_DICTS]

# ---------------------------------------------------------------------------
# 4. Run both policies
# ---------------------------------------------------------------------------

RESULTS = []
for d, inc in zip(INCIDENT_DICTS, INCIDENTS):
    cands = rank(inc, FACILITIES)
    base = baseline_choice(inc, FACILITIES, cands)
    rec = gh60_choice(inc, cands)

    def side(c):
        return {
            "facility_id": c.facility_id,
            "facility_name": c.facility_name,
            "arrival_min": round(c.arrival_min, 1),
            "expected_definitive_min": round(c.expected_definitive_min, 1),
            "p_transfer": round(c.p_transfer, 3),
            "capability_match": round(c.capability_match, 3),
            "missing": list(c.missing),
            "within_60": c.expected_definitive_min <= C.GOLDEN_HOUR_MIN,
        }

    RESULTS.append({
        "incident_id": d["id"],
        "severe": d["severe"],
        "candidates": [c.to_dict() for c in cands],
        "nearest": side(base),
        "gh60": side(rec),
        "same_choice": base.facility_id == rec.facility_id,
    })

# ---------------------------------------------------------------------------
# 5. Triage uncertainty
# ---------------------------------------------------------------------------
# The required capability set is a prediction from a phone description, not a
# diagnosis. With probability (1 - confidence) the true injury needs something
# else, and the chosen facility may not cover it after all.

rng_triage = random.Random(SEED + 7)

for d, inc, res in zip(INCIDENT_DICTS, INCIDENTS, RESULTS):
    if not d["severe"]:
        res["gh60_realistic"] = dict(res["gh60"])
        res["gh60_realistic"]["triage_correct"] = True
        continue

    true_profile = d["profile"]
    if rng_triage.random() > d["confidence"]:
        true_profile = rng_triage.choice(
            [p for p in SEVERE_PROFILES if p != d["profile"]])
    d["true_profile"] = true_profile
    d["triage_correct"] = (true_profile == d["profile"])

    fac = BY_ID[res["gh60"]["facility_id"]]
    t = res["gh60"]["expected_definitive_min"]
    if not is_complete(fac, true_profile, d["hour"]):
        probe = Incident.from_dict({**d, "profile": true_profile})
        onward = None
        best_t = None
        for f in FACILITIES:
            if f.id == fac.id or not is_complete(f, true_profile, d["hour"]):
                continue
            tt = travel_min(abs(f.corridor_km - fac.corridor_km),
                            fac.detour_km + f.detour_km, d["night"], d["rain"])
            if best_t is None or tt < best_t:
                onward, best_t = f, tt
        if onward is not None:
            t = (res["gh60"]["arrival_min"] + d["stabilise_min"]
                 + best_t + C.T_HANDOVER)
        else:
            t = res["gh60"]["arrival_min"] + d["stabilise_min"] + 90.0

    res["gh60_realistic"] = {
        **res["gh60"],
        "expected_definitive_min": round(t, 1),
        "triage_correct": d["triage_correct"],
        "within_60": t <= C.GOLDEN_HOUR_MIN,
    }

# ---------------------------------------------------------------------------
# 6. Summary
# ---------------------------------------------------------------------------

sev = [r for r in RESULTS if r["severe"]]
nonsev = [r for r in RESULTS if not r["severe"]]
TIER = {f.id: f.tier for f in FACILITIES}


def ghcr(rows, key):
    return round(100.0 * sum(1 for r in rows if r[key]["within_60"]) / len(rows), 1)


def mean(rows, key):
    return round(sum(r[key]["expected_definitive_min"] for r in rows) / len(rows), 1)


def load(rows, key):
    counts = {}
    for r in rows:
        counts[r[key]["facility_name"]] = counts.get(r[key]["facility_name"], 0) + 1
    return dict(sorted(counts.items(), key=lambda kv: -kv[1]))


SUMMARY = {
    "seed": SEED,
    "corridor_km": CUM_KM[-1],
    "n_incidents": len(RESULTS),
    "n_severe": len(sev),
    "n_non_severe": len(nonsev),
    "ghcr_nearest_pct": ghcr(sev, "nearest"),
    "ghcr_gh60_pct": ghcr(sev, "gh60"),
    "ghcr_gh60_realistic_pct": ghcr(sev, "gh60_realistic"),
    "mean_definitive_nearest_min": mean(sev, "nearest"),
    "mean_definitive_gh60_min": mean(sev, "gh60"),
    "severe_routed_differently": sum(1 for r in sev if not r["same_choice"]),
    "agreement_pct": round(100.0 * sum(1 for r in sev if r["same_choice"]) / len(sev), 1),
    "mean_p_transfer_nearest": round(
        sum(r["nearest"]["p_transfer"] for r in sev) / len(sev), 3),
    "mean_p_transfer_gh60": round(
        sum(r["gh60"]["p_transfer"] for r in sev) / len(sev), 3),
    "triage_correct_pct": round(
        100.0 * sum(1 for r in sev if r["gh60_realistic"]["triage_correct"]) / len(sev), 1),
    "severe_to_chc_nearest": sum(
        1 for r in sev if TIER[r["nearest"]["facility_id"]] in ("chc", "phc")),
    "severe_to_chc_gh60": sum(
        1 for r in sev if TIER[r["gh60"]["facility_id"]] in ("chc", "phc")),
    "severe_load_nearest": load(sev, "nearest"),
    "severe_load_gh60": load(sev, "gh60"),
    "non_severe_sent_to_tertiary": sum(
        1 for r in nonsev if TIER[r["gh60"]["facility_id"]] in C.TERTIARY_TIERS),
    "facilities_total": len(FACILITIES),
    "facilities_with_orthopaedics": sum(
        1 for f in FACILITIES if f.capability.orthopaedics),
}
SUMMARY["ghcr_delta_pts"] = round(
    SUMMARY["ghcr_gh60_pct"] - SUMMARY["ghcr_nearest_pct"], 1)
SUMMARY["mean_time_saved_min"] = round(
    SUMMARY["mean_definitive_nearest_min"] - SUMMARY["mean_definitive_gh60_min"], 1)
SUMMARY["triage_error_absorbed"] = (
    SUMMARY["ghcr_gh60_realistic_pct"] == SUMMARY["ghcr_gh60_pct"])

# ---------------------------------------------------------------------------
# 7. Coverage profile
# ---------------------------------------------------------------------------

DESERT = []
for km in range(0, 111):
    row = {"km": km}
    for cond, is_rain in (("clear", False), ("rain", True)):
        probe = Incident.from_dict({
            "corridor_km": km, "hour": 2, "night": True, "rain": is_rain,
            "entrapment": False,
            "profile": "head_injury_altered_consciousness",
            "stabilise_min": 50.0,
        })
        best = min(rank(probe, FACILITIES),
                   key=lambda c: c.expected_definitive_min)
        row[f"min_to_definitive_{cond}"] = round(best.expected_definitive_min, 1)
        row[f"facility_{cond}"] = best.facility_id
        row[f"within_60_{cond}"] = best.expected_definitive_min <= C.GOLDEN_HOUR_MIN
    DESERT.append(row)

for cond in ("clear", "rain"):
    gap = [d["km"] for d in DESERT if not d[f"within_60_{cond}"]]
    SUMMARY[f"uncovered_km_{cond}"] = len(gap)
    SUMMARY[f"uncovered_span_{cond}"] = [min(gap), max(gap)] if gap else None

# ---------------------------------------------------------------------------
# 8. Sensitivity to stale capability data
# ---------------------------------------------------------------------------

SENSITIVITY = []
for err in [0.0, 0.1, 0.2, 0.3, 0.4, 0.5]:
    rnd = random.Random(SEED + int(err * 100))
    hits = 0
    for d, res in zip(INCIDENT_DICTS, RESULTS):
        if not d["severe"]:
            continue
        t = res["gh60_realistic"]["expected_definitive_min"]
        if rnd.random() < err:
            t = t + d["stabilise_min"] * 0.6 + 22.0
        if t <= C.GOLDEN_HOUR_MIN:
            hits += 1
    SENSITIVITY.append({"capability_error_rate": err,
                        "ghcr_pct": round(100.0 * hits / len(sev), 1)})

# ---------------------------------------------------------------------------
# 9. Write
# ---------------------------------------------------------------------------

CONSTANTS = {k: getattr(C, k) for k in [
    "T_CALL_TO_DISPATCH", "T_SCENE_BASE", "T_SCENE_ENTRAPMENT", "T_HANDOVER",
    "T_STABILISE_MIN", "T_STABILISE_MAX", "V_HIGHWAY", "V_FEEDER",
    "NIGHT_SPEED_FACTOR", "RAIN_SPEED_FACTOR", "GOLDEN_HOUR_MIN",
]}
CONSTANTS["AMBULANCE_BASES_KM"] = list(C.AMBULANCE_BASES_KM)


def dump(name, obj):
    p = OUT / name
    p.write_text(json.dumps(obj, indent=2))
    print(f"  {name:22s} {p.stat().st_size/1024:7.1f} KB")


if __name__ == "__main__":
    print("Writing fixtures:")
    dump("corridor.json", CORRIDOR)
    dump("facilities.json", FACILITY_DICTS)
    dump("injury_profiles.json", INJURY_PROFILES)
    dump("incidents.json", INCIDENT_DICTS)
    dump("results.json", RESULTS)
    dump("desert.json", DESERT)
    dump("summary.json", {"summary": SUMMARY, "sensitivity": SENSITIVITY,
                          "constants": CONSTANTS})
    print("\nSUMMARY")
    for k, v in SUMMARY.items():
        if isinstance(v, dict):
            print(f"  {k}")
            for kk, vv in v.items():
                print(f"      {kk[:46]:46s} {vv}")
        else:
            print(f"  {k:34s} {v}")
    print("\nSENSITIVITY")
    for s in SENSITIVITY:
        print(f"  err={s['capability_error_rate']:.1f}  GHCR={s['ghcr_pct']}%")
