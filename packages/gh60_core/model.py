"""
The GH60 routing model.

This module is the single implementation of the decision logic. The fixture
builder imports it. The API imports it. There is no second copy in TypeScript,
deliberately: two implementations drift, and when they drift the numbers in the
pitch deck stop matching the numbers in the running system.

Pure functions, no I/O, no framework. Fully tested in tests/.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence

from . import constants as C
from .profiles import profile

R_EARTH_KM = 6371.0088


# ---------------------------------------------------------------------------
# Types
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Capability:
    ct: bool
    ct_hours: Optional[str]
    neurosurgery: bool
    orthopaedics: bool
    general_surgery: bool
    blood_bank: bool
    icu_ventilated: int
    burns: bool

    @staticmethod
    def from_dict(d: dict) -> "Capability":
        return Capability(
            ct=bool(d["ct"]),
            ct_hours=d.get("ct_hours"),
            neurosurgery=bool(d["neurosurgery"]),
            orthopaedics=bool(d["orthopaedics"]),
            general_surgery=bool(d["general_surgery"]),
            blood_bank=bool(d["blood_bank"]),
            icu_ventilated=int(d["icu_ventilated"]),
            burns=bool(d["burns"]),
        )


@dataclass(frozen=True)
class Facility:
    id: str
    name: str
    tier: str
    corridor_km: float
    detour_km: float
    lat: float
    lon: float
    capability: Capability
    occupancy: float
    verified_days_ago: Optional[int] = None

    @staticmethod
    def from_dict(d: dict) -> "Facility":
        return Facility(
            id=d["id"], name=d["name"], tier=d["tier"],
            corridor_km=float(d["corridor_km"]),
            detour_km=float(d["detour_km"]),
            lat=float(d["lat"]), lon=float(d["lon"]),
            capability=Capability.from_dict(d["capability"]),
            occupancy=float(d["occupancy"]),
            verified_days_ago=(d.get("provenance") or {}).get("verified_days_ago"),
        )


@dataclass(frozen=True)
class Incident:
    id: str
    corridor_km: float
    hour: int
    night: bool
    rain: bool
    entrapment: bool
    profile: str
    stabilise_min: float

    @staticmethod
    def from_dict(d: dict) -> "Incident":
        return Incident(
            id=d.get("id", "ad-hoc"),
            corridor_km=float(d["corridor_km"]),
            hour=int(d["hour"]),
            night=bool(d.get("night", d["hour"] >= 19 or d["hour"] < 6)),
            rain=bool(d.get("rain", False)),
            entrapment=bool(d.get("entrapment", False)),
            profile=d["profile"],
            stabilise_min=float(
                d.get("stabilise_min",
                      (C.T_STABILISE_MIN + C.T_STABILISE_MAX) / 2)
            ),
        )


@dataclass(frozen=True)
class Candidate:
    facility_id: str
    facility_name: str
    arrival_min: float
    expected_definitive_min: float
    p_transfer: float
    capability_match: float
    missing: Sequence[str]
    onward_to: Optional[str]

    def to_dict(self) -> dict:
        return {
            "facility_id": self.facility_id,
            "facility_name": self.facility_name,
            "arrival_min": round(self.arrival_min, 1),
            "expected_definitive_min": round(self.expected_definitive_min, 1),
            "p_transfer": round(self.p_transfer, 3),
            "capability_match": round(self.capability_match, 3),
            "missing": list(self.missing),
            "onward_to": self.onward_to,
        }


# ---------------------------------------------------------------------------
# Geometry and travel time
# ---------------------------------------------------------------------------

def haversine_km(a_lat: float, a_lon: float, b_lat: float, b_lon: float) -> float:
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dp = p2 - p1
    dl = math.radians(b_lon - a_lon)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R_EARTH_KM * math.asin(math.sqrt(h))


def effective_speed(base_kmh: float, night: bool, rain: bool) -> float:
    v = base_kmh
    if night:
        v *= C.NIGHT_SPEED_FACTOR
    if rain:
        v *= C.RAIN_SPEED_FACTOR
    return v


def travel_min(km_corridor: float, km_feeder: float,
               night: bool, rain: bool) -> float:
    """Minutes to cover a highway leg plus a feeder-road detour."""
    t = (km_corridor / effective_speed(C.V_HIGHWAY, night, rain)) * 60.0
    t += (km_feeder / effective_speed(C.V_FEEDER, night, rain)) * 60.0
    return t


def response_min(incident_km: float, night: bool, rain: bool,
                 bases_km: Sequence[float] = tuple(C.AMBULANCE_BASES_KM)) -> float:
    """Minutes from the nearest ambulance standing point to the scene."""
    nearest = min(bases_km, key=lambda b: abs(b - incident_km))
    return travel_min(abs(nearest - incident_km), 0.0, night, rain)


# ---------------------------------------------------------------------------
# Capability
# ---------------------------------------------------------------------------

def ct_available(cap: Capability, hour: int) -> bool:
    """CT availability is time-aware.

    Most district facilities run imaging on day shift only. A model that
    ignored this would systematically overstate night-time coverage.
    """
    if not cap.ct:
        return False
    if not cap.ct_hours or cap.ct_hours == "24x7":
        return True
    start, end = cap.ct_hours.split("-")
    return int(start[:2]) <= hour < int(end[:2])


def has_capability(cap: Capability, name: str, hour: int) -> bool:
    if name == "ct":
        return ct_available(cap, hour)
    if name == "icu_ventilated":
        return cap.icu_ventilated >= C.MIN_VENTILATED_BEDS
    return bool(getattr(cap, name))


def capability_match(fac: Facility, injury: str, hour: int) -> float:
    """Weighted fraction of the required capability set this facility covers."""
    required = profile(injury)["required"]
    total = sum(required.values())
    got = sum(w for name, w in required.items()
              if has_capability(fac.capability, name, hour))
    return got / total if total else 1.0


def missing_capabilities(fac: Facility, injury: str, hour: int) -> List[str]:
    """Which required capabilities this facility lacks, highest weight first.

    The dispatcher needs to see WHICH capability is missing, not a score.
    """
    required = profile(injury)["required"]
    absent = [(name, w) for name, w in required.items()
              if not has_capability(fac.capability, name, hour)]
    absent.sort(key=lambda kv: -kv[1])
    return [name for name, _ in absent]


def p_transfer(fac: Facility, injury: str, hour: int) -> float:
    """Probability the patient is stabilised here and moved on.

    Partial capability earns partial credit by design.
    """
    m = capability_match(fac, injury, hour)
    p = C.P_TRANSFER_BASE + C.P_TRANSFER_SCALE * (1.0 - m) ** C.P_TRANSFER_EXPONENT
    p += max(0.0, fac.occupancy - C.OCCUPANCY_PRESSURE_THRESHOLD) * C.OCCUPANCY_PRESSURE_SLOPE
    return min(C.P_TRANSFER_CEILING, max(C.P_TRANSFER_FLOOR, p))


def is_complete(fac: Facility, injury: str, hour: int) -> bool:
    return capability_match(fac, injury, hour) >= 0.999


# ---------------------------------------------------------------------------
# The clock
# ---------------------------------------------------------------------------

def arrival_min(inc: Incident, fac: Facility) -> float:
    """Call received to clinical handover at this facility."""
    km_corridor = abs(fac.corridor_km - inc.corridor_km)
    t = C.T_CALL_TO_DISPATCH
    t += response_min(inc.corridor_km, inc.night, inc.rain)
    t += C.T_SCENE_BASE + (C.T_SCENE_ENTRAPMENT if inc.entrapment else 0.0)
    t += travel_min(km_corridor, fac.detour_km, inc.night, inc.rain)
    t += C.T_HANDOVER
    return t


def timeline(inc: Incident, fac: Facility, transferred: bool,
             onward: Optional[Facility] = None) -> List[dict]:
    """Labelled clock segments, for the timeline strip in the UI."""
    segs = [
        {"key": "dispatch", "label": "Dispatch", "min": C.T_CALL_TO_DISPATCH},
        {"key": "response", "label": "Response",
         "min": response_min(inc.corridor_km, inc.night, inc.rain)},
        {"key": "scene", "label": "On scene",
         "min": C.T_SCENE_BASE + (C.T_SCENE_ENTRAPMENT if inc.entrapment else 0.0)},
        {"key": "transport", "label": "Transport",
         "min": travel_min(abs(fac.corridor_km - inc.corridor_km),
                           fac.detour_km, inc.night, inc.rain)},
        {"key": "handover", "label": "Handover", "min": C.T_HANDOVER},
    ]
    if transferred and onward is not None:
        segs.append({"key": "stabilise", "label": "Stabilise and refer",
                     "min": inc.stabilise_min})
        segs.append({"key": "leg2", "label": "Transfer",
                     "min": travel_min(
                         abs(onward.corridor_km - fac.corridor_km),
                         fac.detour_km + onward.detour_km,
                         inc.night, inc.rain)})
        segs.append({"key": "handover2", "label": "Handover",
                     "min": C.T_HANDOVER})
    for s in segs:
        s["min"] = round(s["min"], 1)
    return segs


def best_complete(inc: Incident, facilities: Sequence[Facility],
                  exclude_id: Optional[str] = None):
    """The facility that can actually complete treatment, soonest."""
    best, best_t = None, None
    for f in facilities:
        if f.id == exclude_id or not is_complete(f, inc.profile, inc.hour):
            continue
        t = arrival_min(inc, f)
        if best_t is None or t < best_t:
            best, best_t = f, t
    return best, best_t


def expected_definitive_min(inc: Incident, fac: Facility,
                            facilities: Sequence[Facility]):
    """Expected minutes from the call to DEFINITIVE care via this facility.

    Returns (arrival, expected, p_transfer, onward_facility_id).
    """
    t1 = arrival_min(inc, fac)
    p = p_transfer(fac, inc.profile, inc.hour)
    if p <= 0.05:
        return t1, t1, p, None

    onward, _ = best_complete(inc, facilities, exclude_id=fac.id)
    if onward is None:
        # Nowhere on the corridor can finish the job. Charge a conservative
        # out-of-region transfer rather than pretending the path ends here.
        return t1, t1 + inc.stabilise_min + 90.0, p, None

    leg2 = travel_min(abs(onward.corridor_km - fac.corridor_km),
                      fac.detour_km + onward.detour_km, inc.night, inc.rain)
    transferred_path = t1 + inc.stabilise_min + leg2 + C.T_HANDOVER
    expected = (1 - p) * t1 + p * transferred_path
    return t1, expected, p, onward.id


# ---------------------------------------------------------------------------
# Ranking and policies
# ---------------------------------------------------------------------------

def rank(inc: Incident, facilities: Sequence[Facility]) -> List[Candidate]:
    """Every candidate facility, sorted by expected time to definitive care."""
    out: List[Candidate] = []
    for f in facilities:
        t1, exp, p, onward = expected_definitive_min(inc, f, facilities)
        out.append(Candidate(
            facility_id=f.id,
            facility_name=f.name,
            arrival_min=t1,
            expected_definitive_min=exp,
            p_transfer=p,
            capability_match=capability_match(f, inc.profile, inc.hour),
            missing=missing_capabilities(f, inc.profile, inc.hour),
            onward_to=onward,
        ))
    out.sort(key=lambda c: c.expected_definitive_min)
    return out


def baseline_choice(inc: Incident, facilities: Sequence[Facility],
                    candidates: Sequence[Candidate]) -> Candidate:
    """Current practice: nearest facility that will admit, excluding PHCs.

    Modelling the baseline as 'nearest of anything' would be a strawman.
    """
    tier = {f.id: f.tier for f in facilities}
    eligible = [c for c in candidates
                if tier[c.facility_id] not in C.BASELINE_EXCLUDED_TIERS]
    return min(eligible or candidates, key=lambda c: c.arrival_min)


def gh60_choice(inc: Incident, candidates: Sequence[Candidate]) -> Candidate:
    """GH60 policy.

    Severe: minimise expected time to definitive care.
    Stable: nearest ADEQUATE facility. Stable cases are never escalated to the
    highest-capability centre - a system that sent everyone to the largest
    hospital would be rejected by any EMS operator on day one.
    """
    if profile(inc.profile)["severe"]:
        return min(candidates, key=lambda c: c.expected_definitive_min)
    adequate = [c for c in candidates
                if c.capability_match >= C.STABLE_ADEQUACY_THRESHOLD]
    return min(adequate or candidates, key=lambda c: c.arrival_min)


def decide(inc: Incident, facilities: Sequence[Facility]) -> dict:
    """Full decision payload for one incident. This is what the API returns."""
    by_id = {f.id: f for f in facilities}
    candidates = rank(inc, facilities)
    base = baseline_choice(inc, facilities, candidates)
    rec = gh60_choice(inc, candidates)

    def leg(c: Candidate) -> dict:
        fac = by_id[c.facility_id]
        transferred = c.onward_to is not None and c.p_transfer > 0.5
        onward = by_id.get(c.onward_to) if c.onward_to else None
        segs = timeline(inc, fac, transferred, onward)
        return {
            **c.to_dict(),
            "within_60": c.expected_definitive_min <= C.GOLDEN_HOUR_MIN,
            "timeline": segs,
            # the drawn path's length; differs from expected_definitive_min,
            # which weights the transfer path by p_transfer
            "path_min": round(sum(s["min"] for s in segs), 1),
        }

    return {
        "incident_id": inc.id,
        "severe": profile(inc.profile)["severe"],
        "profile": inc.profile,
        "profile_label": profile(inc.profile)["label"],
        "confidence": profile(inc.profile)["confidence"],
        "required_capability": profile(inc.profile)["required"],
        "candidates": [c.to_dict() for c in candidates],
        "baseline": leg(base),
        "recommendation": leg(rec),
        "agrees_with_current_practice": base.facility_id == rec.facility_id,
        "golden_hour_min": C.GOLDEN_HOUR_MIN,
    }
