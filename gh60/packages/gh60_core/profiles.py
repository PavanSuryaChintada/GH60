"""
Injury profiles and the capability each one requires.

GH60 never produces a diagnosis. It produces a REQUIRED CAPABILITY SET with a
confidence, derived from the mechanism and visible signs a caller describes.
That distinction is the clinical and legal safety argument for the whole
system; keep it intact in every layer.
"""

from typing import Dict, TypedDict


class Profile(TypedDict):
    label: str
    required: Dict[str, float]
    severe: bool
    confidence: float
    share: float


INJURY_PROFILES: Dict[str, Profile] = {
    "head_injury_altered_consciousness": {
        "label": "Head injury, altered consciousness",
        "required": {"ct": 1.0, "neurosurgery": 1.0,
                     "icu_ventilated": 0.8, "blood_bank": 0.6},
        "severe": True, "confidence": 0.82, "share": 0.21,
    },
    "polytrauma_unstable": {
        "label": "Polytrauma, unstable vitals",
        "required": {"ct": 1.0, "neurosurgery": 0.7, "general_surgery": 1.0,
                     "blood_bank": 1.0, "icu_ventilated": 1.0},
        "severe": True, "confidence": 0.76, "share": 0.14,
    },
    "blunt_abdominal_shock": {
        "label": "Blunt abdominal trauma with shock",
        "required": {"general_surgery": 1.0, "blood_bank": 1.0,
                     "icu_ventilated": 0.8, "ct": 0.7},
        "severe": True, "confidence": 0.71, "share": 0.13,
    },
    "chest_flail_respiratory_distress": {
        "label": "Chest injury, respiratory distress",
        "required": {"general_surgery": 1.0, "icu_ventilated": 1.0, "ct": 0.7},
        "severe": True, "confidence": 0.79, "share": 0.10,
    },
    "spinal_suspected_deficit": {
        "label": "Suspected spinal injury with deficit",
        "required": {"ct": 1.0, "neurosurgery": 0.9, "orthopaedics": 0.8},
        "severe": True, "confidence": 0.64, "share": 0.08,
    },
    "multiple_long_bone_open": {
        "label": "Open long-bone fractures",
        "required": {"orthopaedics": 1.0, "blood_bank": 0.8,
                     "general_surgery": 0.6},
        "severe": True, "confidence": 0.88, "share": 0.11,
    },
    "burns_major": {
        "label": "Major burns (vehicle fire)",
        "required": {"burns": 1.0, "icu_ventilated": 0.9, "blood_bank": 0.5},
        "severe": True, "confidence": 0.85, "share": 0.03,
    },
    "isolated_limb_stable": {
        "label": "Isolated limb injury, stable",
        "required": {"orthopaedics": 0.6},
        "severe": False, "confidence": 0.90, "share": 0.20,
    },
}

SEVERE_PROFILES = [k for k, v in INJURY_PROFILES.items() if v["severe"]]


def profile(key: str) -> Profile:
    if key not in INJURY_PROFILES:
        raise KeyError(
            f"unknown injury profile {key!r}; "
            f"known: {sorted(INJURY_PROFILES)}"
        )
    return INJURY_PROFILES[key]
