"""
Tests for the GH60 model.

These are not coverage theatre. Each one pins down a property the pitch claims,
so that if someone changes a constant and a claim stops being true, a test
fails rather than a judge noticing.

Run:  python3 -m pytest packages/gh60_core/tests -q
"""

import json
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", ".."))

from packages.gh60_core import (  # noqa: E402
    Facility, Incident, constants as C,
    capability_match, ct_available, missing_capabilities, p_transfer,
    travel_min, response_min, arrival_min, rank, baseline_choice,
    gh60_choice, decide, is_complete,
)

DATA = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data")


@pytest.fixture(scope="module")
def facilities():
    with open(os.path.join(DATA, "facilities.json")) as fh:
        return [Facility.from_dict(d) for d in json.load(fh)]


def fac(facilities, fid):
    return next(f for f in facilities if f.id == fid)


# --- capability -------------------------------------------------------------

def test_ct_hours_are_respected(facilities):
    """Vizianagaram DHH has a CT scanner on day shift only.

    If this ever returns True at 02:00 the model is overstating night-time
    coverage, which is the exact failure the time-aware check exists to stop.
    """
    dhh = fac(facilities, "dhh-vzm")
    assert dhh.capability.ct is True
    assert ct_available(dhh.capability, 14) is True
    assert ct_available(dhh.capability, 2) is False


def test_head_injury_match_drops_at_night_for_day_only_ct(facilities):
    dhh = fac(facilities, "dhh-vzm")
    day = capability_match(dhh, "head_injury_altered_consciousness", 14)
    night = capability_match(dhh, "head_injury_altered_consciousness", 2)
    assert night < day


def test_chc_covers_nothing_for_severe_injury(facilities):
    chc = fac(facilities, "chc-ran")
    assert capability_match(chc, "head_injury_altered_consciousness", 12) == 0.0
    assert set(missing_capabilities(chc, "head_injury_altered_consciousness", 12)) == {
        "ct", "neurosurgery", "icu_ventilated", "blood_bank"
    }


def test_missing_capabilities_ordered_by_weight(facilities):
    chc = fac(facilities, "chc-ran")
    missing = missing_capabilities(chc, "head_injury_altered_consciousness", 12)
    # ct and neurosurgery carry weight 1.0, icu 0.8, blood bank 0.6
    assert missing[-1] == "blood_bank"


def test_single_ventilator_is_not_a_capability():
    cap = {"ct": True, "ct_hours": "24x7", "neurosurgery": True,
           "orthopaedics": True, "general_surgery": True, "blood_bank": True,
           "icu_ventilated": 1, "burns": True}
    f = Facility.from_dict({
        "id": "x", "name": "X", "tier": "district_hq", "corridor_km": 50,
        "detour_km": 0, "lat": 18.0, "lon": 83.5, "capability": cap,
        "occupancy": 0.5,
    })
    assert is_complete(f, "polytrauma_unstable", 12) is False


# --- transfer probability ---------------------------------------------------

def test_p_transfer_monotonic_in_match_at_fixed_occupancy(facilities):
    """Better capability must mean a lower chance of being moved on.

    Occupancy is held constant: it is a second, independent term, so two
    equally capable facilities can differ in p_transfer. That is intended -
    see test_occupancy_pressure_raises_transfer_probability.
    """
    inj, hour = "head_injury_altered_consciousness", 12
    rebased = [
        Facility(**{**f.__dict__, "occupancy": 0.5}) for f in facilities
    ]
    ordered = sorted(rebased, key=lambda f: capability_match(f, inj, hour))
    ps = [p_transfer(f, inj, hour) for f in ordered]
    assert ps == sorted(ps, reverse=True)


def test_complete_facility_has_low_transfer_probability(facilities):
    rims = fac(facilities, "rims-skl")
    assert p_transfer(rims, "head_injury_altered_consciousness", 12) < 0.1


def test_partial_capability_gets_partial_credit(facilities):
    """A near-match must not be treated as a certain transfer.

    If this fails, the baseline policy is being strawmanned and the headline
    improvement is inflated.
    """
    ah = fac(facilities, "ah-nsp")   # ortho + surgery + blood bank, no CT
    p = p_transfer(ah, "multiple_long_bone_open", 12)
    assert 0.04 < p < 0.5


def test_occupancy_pressure_raises_transfer_probability(facilities):
    kgh = fac(facilities, "kgh-vsp")       # occupancy 0.91, fully capable
    seven = fac(facilities, "7h-vsp")      # occupancy 0.80, fully capable
    inj = "polytrauma_unstable"
    assert p_transfer(kgh, inj, 12) > p_transfer(seven, inj, 12)


# --- travel time ------------------------------------------------------------

def test_rain_slows_travel_and_night_speeds_it():
    clear_day = travel_min(50, 0, night=False, rain=False)
    rain_day = travel_min(50, 0, night=False, rain=True)
    clear_night = travel_min(50, 0, night=True, rain=False)
    assert rain_day > clear_day > clear_night


def test_feeder_road_is_slower_per_km_than_highway():
    assert travel_min(0, 10, False, False) > travel_min(10, 0, False, False)


def test_response_time_uses_nearest_base():
    assert response_min(3, False, False) == pytest.approx(0.0, abs=1e-9)
    assert response_min(50, False, False) > 0


def test_entrapment_adds_scene_time(facilities):
    f = fac(facilities, "rims-skl")
    base = dict(corridor_km=20, hour=12, night=False, rain=False,
                profile="polytrauma_unstable", stabilise_min=50.0)
    without = arrival_min(Incident.from_dict({**base, "entrapment": False}), f)
    with_ = arrival_min(Incident.from_dict({**base, "entrapment": True}), f)
    assert with_ - without == pytest.approx(C.T_SCENE_ENTRAPMENT)


# --- policies ---------------------------------------------------------------

def test_baseline_never_selects_a_phc(facilities):
    """Crews do not take trauma to a primary health centre."""
    inc = Incident.from_dict(dict(
        corridor_km=92, hour=12, night=False, rain=False, entrapment=False,
        profile="head_injury_altered_consciousness", stabilise_min=50.0))
    cands = rank(inc, facilities)
    assert baseline_choice(inc, facilities, cands).facility_id != "phc-anp"


def test_stable_injury_is_not_escalated(facilities):
    """A stable limb injury must not be sent past an adequate facility."""
    inc = Incident.from_dict(dict(
        corridor_km=41, hour=12, night=False, rain=False, entrapment=False,
        profile="isolated_limb_stable", stabilise_min=50.0))
    cands = rank(inc, facilities)
    choice = gh60_choice(inc, cands)
    nearest_adequate = min(
        (c for c in cands if c.capability_match >= C.STABLE_ADEQUACY_THRESHOLD),
        key=lambda c: c.arrival_min)
    assert choice.facility_id == nearest_adequate.facility_id


def test_severe_mid_corridor_case_is_rerouted(facilities):
    """The core claim: mid-corridor, the nearest facility is the wrong one."""
    inc = Incident.from_dict(dict(
        corridor_km=48, hour=2, night=True, rain=False, entrapment=False,
        profile="head_injury_altered_consciousness", stabilise_min=50.0))
    d = decide(inc, facilities)
    assert d["agrees_with_current_practice"] is False
    assert d["baseline"]["capability_match"] < 1.0
    assert d["recommendation"]["capability_match"] == 1.0
    assert (d["recommendation"]["expected_definitive_min"]
            < d["baseline"]["expected_definitive_min"])


def test_recommendation_is_never_worse_than_baseline_for_severe(facilities):
    """Sweep the corridor: GH60 must never lose to current practice."""
    for km in range(0, 111, 5):
        for hour in (2, 14):
            for rain in (False, True):
                inc = Incident.from_dict(dict(
                    corridor_km=km, hour=hour, night=hour < 6, rain=rain,
                    entrapment=False, profile="polytrauma_unstable",
                    stabilise_min=50.0))
                d = decide(inc, facilities)
                assert (d["recommendation"]["expected_definitive_min"]
                        <= d["baseline"]["expected_definitive_min"] + 1e-6), \
                    f"GH60 lost at km={km} hour={hour} rain={rain}"


def test_agrees_with_current_practice_near_a_capable_facility(facilities):
    """Close to RIMS, nearest and best are the same. A system that overrode
    every decision would be suspect."""
    inc = Incident.from_dict(dict(
        corridor_km=4, hour=12, night=False, rain=False, entrapment=False,
        profile="head_injury_altered_consciousness", stabilise_min=50.0))
    assert decide(inc, facilities)["agrees_with_current_practice"] is True


def test_timeline_segments_sum_to_reported_time(facilities):
    inc = Incident.from_dict(dict(
        corridor_km=48, hour=2, night=True, rain=False, entrapment=True,
        profile="head_injury_altered_consciousness", stabilise_min=50.0))
    d = decide(inc, facilities)
    rec = d["recommendation"]
    assert sum(s["min"] for s in rec["timeline"]) == pytest.approx(
        rec["arrival_min"], abs=0.3)


def test_path_min_is_the_drawn_path_not_the_expectation(facilities):
    """The demo case: CHC Cheepurupalli's drawn path includes the transfer,
    so its length exceeds the p-weighted expected time to definitive care."""
    inc = Incident.from_dict(dict(
        corridor_km=48, hour=2, night=True, rain=False, entrapment=False,
        profile="head_injury_altered_consciousness", stabilise_min=50.0))
    d = decide(inc, facilities)
    for side in (d["baseline"], d["recommendation"]):
        assert side["path_min"] == round(sum(s["min"] for s in side["timeline"]), 1)
    base = d["baseline"]
    assert base["timeline"][-1]["key"] == "handover2"
    assert base["path_min"] > base["expected_definitive_min"]
    assert d["recommendation"]["path_min"] == d["recommendation"]["arrival_min"]


# --- the honest findings ----------------------------------------------------

def test_rain_opens_an_uncoverable_gap(facilities):
    """In rain there is a stretch no routing policy can rescue.

    This test exists so the limitation cannot silently disappear.
    """
    uncovered = []
    for km in range(0, 111):
        inc = Incident.from_dict(dict(
            corridor_km=km, hour=2, night=True, rain=True, entrapment=False,
            profile="head_injury_altered_consciousness", stabilise_min=50.0))
        best = min(rank(inc, facilities),
                   key=lambda c: c.expected_definitive_min)
        if best.expected_definitive_min > C.GOLDEN_HOUR_MIN:
            uncovered.append(km)
    assert len(uncovered) > 0
    assert min(uncovered) > 20 and max(uncovered) < 95


def test_clear_weather_corridor_is_fully_covered(facilities):
    for km in range(0, 111, 2):
        inc = Incident.from_dict(dict(
            corridor_km=km, hour=2, night=True, rain=False, entrapment=False,
            profile="head_injury_altered_consciousness", stabilise_min=50.0))
        best = min(rank(inc, facilities),
                   key=lambda c: c.expected_definitive_min)
        assert best.expected_definitive_min <= C.GOLDEN_HOUR_MIN, f"km={km}"
