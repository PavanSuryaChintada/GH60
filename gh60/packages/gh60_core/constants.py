"""
GH60 model constants.

Every value here is a modelling assumption. They are gathered in one file so a
reviewer can find and challenge all of them in one place, and so the API and the
fixture builder can never disagree about them.

Justification for each: docs/METHOD.md.
"""

# --- clock segments, minutes -------------------------------------------------

T_CALL_TO_DISPATCH = 2.0      # 108 call handling and vehicle assignment
T_SCENE_BASE = 12.0           # on-scene assessment and packaging
T_SCENE_ENTRAPMENT = 9.0      # added when extrication is needed
T_HANDOVER = 4.0              # arrival to clinical handover

# Time spent at a facility that cannot complete treatment, before the patient
# moves on: resuscitation, imaging attempt, referral decision, finding an
# accepting bed, re-packaging, waiting for transport.
#
# This is the most consequential constant in the model and no measured value
# exists for this corridor. See docs/LIMITS.md.
T_STABILISE_MIN = 38.0
T_STABILISE_MAX = 62.0

# --- speeds, km/h ------------------------------------------------------------

V_HIGHWAY = 62.0              # ambulance mean on four-lane NH-16
V_FEEDER = 34.0               # district / state road detour

NIGHT_SPEED_FACTOR = 1.12     # emptier roads, 19:00-06:00
RAIN_SPEED_FACTOR = 0.74      # wet surface, reduced visibility

# --- deployment --------------------------------------------------------------

AMBULANCE_BASES_KM = [3, 32, 66, 92, 110]

# --- thresholds --------------------------------------------------------------

GOLDEN_HOUR_MIN = 60.0

# A facility counts as having ventilated ICU capability only at two or more
# beds. One bed that may already be occupied is not a capability.
MIN_VENTILATED_BEDS = 2

# Occupancy above which a fully capable unit starts referring out anyway.
OCCUPANCY_PRESSURE_THRESHOLD = 0.86
OCCUPANCY_PRESSURE_SLOPE = 1.2

# Transfer probability curve. The exponent gives partial capability partial
# credit on purpose: treating a near-match as a certain transfer would
# strawman the baseline policy.
P_TRANSFER_FLOOR = 0.04
P_TRANSFER_CEILING = 0.95
P_TRANSFER_BASE = 0.05
P_TRANSFER_SCALE = 0.90
P_TRANSFER_EXPONENT = 1.3

# Stable injuries are routed to the nearest facility at or above this match.
# They are never escalated to the highest-capability centre.
STABLE_ADEQUACY_THRESHOLD = 0.6

# Tiers a crew would not take trauma to, excluded from the baseline policy.
BASELINE_EXCLUDED_TIERS = frozenset({"phc"})

TERTIARY_TIERS = frozenset({
    "govt_medical_college",
    "private_tertiary",
    "private_medical_college",
})

SEED = 20261215
