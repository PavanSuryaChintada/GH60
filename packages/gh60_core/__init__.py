"""GH60 — the routing model, shared by the fixture builder and the API."""

from . import constants
from .profiles import INJURY_PROFILES, SEVERE_PROFILES, profile
from .model import (
    Capability, Facility, Incident, Candidate,
    haversine_km, effective_speed, travel_min, response_min,
    ct_available, has_capability, capability_match, missing_capabilities,
    p_transfer, is_complete,
    arrival_min, timeline, best_complete, expected_definitive_min,
    rank, baseline_choice, gh60_choice, decide,
)

__all__ = [
    "constants", "INJURY_PROFILES", "SEVERE_PROFILES", "profile",
    "Capability", "Facility", "Incident", "Candidate",
    "haversine_km", "effective_speed", "travel_min", "response_min",
    "ct_available", "has_capability", "capability_match",
    "missing_capabilities", "p_transfer", "is_complete",
    "arrival_min", "timeline", "best_complete", "expected_definitive_min",
    "rank", "baseline_choice", "gh60_choice", "decide",
]

__version__ = "0.1.0"
