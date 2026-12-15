# GH60 — API contract

Base URL from `VITE_API_BASE`, default `http://localhost:8000`.
Interactive docs at `/docs`. This file is the summary the frontend is built against.

All times are **minutes from the call being received**. All probabilities are 0–1, not
percentages. Facility capability values are **illustrative** — every relevant response
carries `provenance_warning`, and the interface must render it.

---

## Meta

### `GET /health`
```json
{ "status": "ok", "facilities": 13, "db": "/path/gh60.db" }
```

### `GET /api/constants`
Every modelling assumption, so the frontend never hardcodes one.
```json
{
  "golden_hour_min": 60.0,
  "t_call_to_dispatch": 2.0, "t_scene_base": 12.0,
  "t_scene_entrapment": 9.0, "t_handover": 4.0,
  "t_stabilise_min": 38.0, "t_stabilise_max": 62.0,
  "v_highway": 62.0, "v_feeder": 34.0,
  "night_speed_factor": 1.12, "rain_speed_factor": 0.74,
  "ambulance_bases_km": [3, 32, 66, 92, 110],
  "provenance_warning": "Capability values are illustrative, ..."
}
```

---

## Reference

### `GET /api/corridor`
`{ name, state, length_km, provenance, anchors: [{ name, km, lat, lon }] }`

### `GET /api/facilities`
```json
{
  "provenance_warning": "...",
  "facilities": [{
    "id": "mims-nlm",
    "name": "Maharajah's Institute of Medical Sciences, Nellimarla",
    "tier": "private_medical_college",
    "corridor_km": 62, "detour_km": 9, "lat": 18.0, "lon": 83.4,
    "capability": {
      "ct": true, "ct_hours": "24x7", "neurosurgery": true,
      "orthopaedics": true, "general_surgery": true, "blood_bank": true,
      "icu_ventilated": 8, "burns": false
    },
    "occupancy": 0.75,
    "provenance": {
      "names": "public listing",
      "capability_values": "illustrative",
      "verified_days_ago": 33,
      "note": "..."
    },
    "freshness": "ageing",
    "updated_at": "2026-12-15 07:10:02"
  }]
}
```

`freshness`: `fresh` ≤30 days · `ageing` 31–120 · `stale` >120 · `unknown`.
`ct_hours` is `"24x7"` or `"HH:MM-HH:MM"` — **CT availability is time-aware**, and a
day-only scanner is absent at 02:00.

### `GET /api/facilities/{id}`
One facility, plus `changes[]` — the audit trail of capability edits
(`field, old_value, new_value, changed_by, reason, changed_at`).

### `GET /api/injury-profiles`
```json
{ "head_injury_altered_consciousness": {
    "label": "Head injury, altered consciousness",
    "required": { "ct": 1.0, "neurosurgery": 1.0,
                  "icu_ventilated": 0.8, "blood_bank": 0.6 },
    "severe": true, "confidence": 0.82, "share": 0.21 } }
```

### `GET /api/incidents` · `GET /api/incidents/{id}`
`{ id, corridor_km, lat, lon, hour, night, rain, vehicle, entrapment,
   profile, profile_label, severe, confidence, stabilise_min }`

---

## Decision

### `GET /api/incidents/{id}/decision?record=false`
Runs the model **now**, against current capability. Not a precomputed lookup — a
capability change made a second ago is reflected immediately.

```json
{
  "incident_id": "INC-004",
  "severe": true,
  "profile": "head_injury_altered_consciousness",
  "profile_label": "Head injury, altered consciousness",
  "confidence": 0.82,
  "required_capability": { "ct": 1.0, "neurosurgery": 1.0, "icu_ventilated": 0.8, "blood_bank": 0.6 },
  "candidates": [ /* all 13, sorted by expected_definitive_min ascending */ ],
  "baseline":       { /* side, see below */ },
  "recommendation": { /* side, see below */ },
  "agrees_with_current_practice": false,
  "golden_hour_min": 60.0,
  "incident": { /* the incident record */ },
  "provenance_warning": "..."
}
```

**Candidate**
```json
{
  "facility_id": "chc-chp", "facility_name": "CHC Cheepurupalli",
  "arrival_min": 41.0,
  "expected_definitive_min": 114.5,
  "p_transfer": 0.95,
  "capability_match": 0.0,
  "missing": ["ct", "neurosurgery", "icu_ventilated", "blood_bank"],
  "onward_to": "mims-nlm"
}
```

`missing` is ordered by requirement weight, highest first. Render the segment bar from
`required_capability` and `missing`, **not** from `capability_match` as a percentage —
a dispatcher needs to see *which* capability is absent.

**Side** (`baseline`, `recommendation`) is a candidate plus:
```json
{ "within_60": true,
  "timeline": [
    { "key": "dispatch",  "label": "Dispatch",  "min": 2.0 },
    { "key": "response",  "label": "Response",  "min": 6.9 },
    { "key": "scene",     "label": "On scene",  "min": 12.0 },
    { "key": "transport", "label": "Transport", "min": 33.2 },
    { "key": "handover",  "label": "Handover",  "min": 4.0 }
  ] }
```
When the patient is transferred onward, three further segments appear:
`stabilise`, `leg2`, `handover2`.

Each side also carries `path_min`, the sum of its `timeline` segments: the length of
the drawn path. For a transferred patient it exceeds `expected_definitive_min`, which
weights the transfer path by `p_transfer`.

### `POST /api/decide`
The endpoint a 108 dispatch console would call.
```json
{ "corridor_km": 48, "hour": 2,
  "profile": "head_injury_altered_consciousness",
  "rain": false, "entrapment": false, "stabilise_min": null, "id": "ad-hoc" }
```
`corridor_km` 0–110, `hour` 0–23, `profile` must be known — otherwise `422`.
Returns the same payload shape, without `incident`.

### `PATCH /api/facilities/{id}/capability`
Capability is a parameter, not a constant. This is how that claim becomes testable.

```json
{ "ct": false, "reason": "scanner awaiting a part", "changed_by": "dispatcher-02" }
```
Mutable: `ct, ct_hours, neurosurgery, orthopaedics, general_surgery, blood_bank,
icu_ventilated, occupancy, burns`. Anything else → `400`.

```json
{ "facility": { /* updated */ },
  "applied": { "ct": { "from": 1, "to": 0 } },
  "incidents_rerouted": 9,
  "moved": [{ "incident_id": "INC-018", "from": "mims-nlm", "to": "7h-vsp" }] }
```
Every field change is written to `capability_change` with who and why.

### `POST /api/reset`
Restores seeded capability values. **Run before recording the demo.**

### `GET /api/prearrival/{incident_id}`
What the receiving trauma bay sees. Carries `caveat` — *derived from a phone
description, a prediction not a diagnosis* — which must be rendered verbatim.

---

## Analysis

### `GET /api/coverage?condition=clear|rain&profile=…&hour=2&disable=…`
Time to definitive care from every kilometre. Optional `disable=facility_id:capability`
is a what-if: that capability is treated as out of service for this response only and
nothing is stored. `400` for an unknown capability, `404` for an unknown facility.
```json
{ "condition": "rain", "disabled": null, "uncovered_km": 33, "uncovered_span": [34, 85],
  "uncovered_runs": [[34, 54], [74, 85]],
  "golden_hour_min": 60.0,
  "profile_rows": [{ "km": 0, "min_to_definitive": 28.4,
                     "facility_id": "rims-skl", "within_60": true }] }
```
With `disable=mims-nlm:ct` the same call returns `"uncovered_km": 52`,
`"uncovered_runs": [[34, 85]]`.

### `GET /api/impact`
Both policies over the whole seeded set, computed live.
```json
{ "n_incidents": 60, "n_severe": 50, "n_stable": 10,
  "ghcr_baseline_pct": 26.0, "ghcr_gh60_pct": 84.0,
  "mean_definitive_baseline_min": 91.9, "mean_definitive_gh60_min": 48.8,
  "mean_time_saved_min": 43.1,
  "agreement_pct": 20.0, "agreement_n": 10, "severe_to_chc_baseline": 33,
  "load_baseline": { "CHC Kothavalasa": 15 },
  "load_gh60": { "RIMS Srikakulam": 22 },
  "severe_load_baseline": { "CHC Kothavalasa": 11 },
  "severe_load_gh60": { "RIMS Srikakulam": 19 },
  "rows": [ /* per incident, each with "severe" */ ],
  "caveat": "... GHCR falls to 52% when 30% of capability records are stale ..." }
```
Render `caveat`. Do not drop it.

### `GET /api/sensitivity`
```json
{ "sensitivity": [{ "capability_error_rate": 0.3, "ghcr_pct": 52.0 }],
  "note": "... Never quote 84% without 52%." }
```

---

## Errors

| Code | When |
|---|---|
| `400` | no mutable capability field supplied; unknown field |
| `404` | unknown facility, incident or profile id |
| `422` | validation — unknown injury profile, `corridor_km` out of range, bad hour |
| `503` | fixtures not built — run `tools/build_fixtures.py` |

FastAPI's default `{"detail": "..."}` body throughout.

---

## Frontend rules

1. **No routing arithmetic in TypeScript.** If a number is not in a response, add it to
   `packages/gh60_core` with a test and expose it. Never compute it in a component.
2. **Render `provenance_warning` persistently.**
3. **`ghcr_gh60_pct` and the 30% sensitivity figure must render in the same component.**
   There is a test for this.
4. **Offline fallback** to the committed `data/*.json` with an honest banner. Never a
   blank screen, never a pretence that the API is up.
