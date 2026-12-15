# GH60 — the model

Everything the ranking depends on, stated openly. Every constant here is a modelling
assumption and should be the first thing a reviewer attacks. They are written down
precisely so that they *can* be attacked.

Source of truth: `build_fixtures.py`. This document explains it; it does not restate it.

---

## The clock

GH60 measures **time from the call being received to clinical handover at a facility
that can complete the patient's treatment.** Not time to the nearest hospital. Not
response time. Time to *definitive* care.

```
T0   call received
 +   t_dispatch        call handling at the 108 centre
 +   t_response        ambulance standing point → scene
 +   t_scene           extrication and packaging
 +   t_transport       scene → facility
 +   t_handover        arrival → clinical handover
 =   arrival at facility 1

 if facility 1 cannot complete treatment:
 +   t_stabilise       resuscitation, imaging attempt, referral decision,
                       finding an accepting bed, re-packaging, waiting for transport
 +   t_leg2            facility 1 → facility 2
 +   t_handover
 =   arrival at definitive care
```

**Golden Hour Compliance Rate (GHCR)** is the share of severe cases where that final
arrival is within 60 minutes of T0.

---

## Constants

| Constant | Value | Basis and how to attack it |
|---|---:|---|
| `T_CALL_TO_DISPATCH` | 2.0 min | Call handling and vehicle assignment at a 108 centre. Optimistic for a busy centre. |
| `T_SCENE_BASE` | 12.0 min | On-scene assessment and packaging. Varies widely with crew experience. |
| `T_SCENE_ENTRAPMENT` | +9.0 min | Added when extrication is needed; 28% of incidents. Conservative — serious entrapment can take far longer. |
| `T_HANDOVER` | 4.0 min | Arrival to clinical handover. Optimistic for a crowded casualty department. |
| `T_STABILISE` | 38–62 min | **The most consequential constant in the model.** Time spent at a facility that cannot complete treatment before the patient moves on. Drawn uniformly per incident. |
| `V_HIGHWAY` | 62 km/h | Ambulance mean speed on four-lane NH-16, including slowing at junctions. |
| `V_FEEDER` | 34 km/h | District and state roads on the detour from the highway to an off-corridor facility. |
| `NIGHT_SPEED_FACTOR` | ×1.12 | Roads are emptier at night. Applied 19:00–06:00. |
| `RAIN_SPEED_FACTOR` | ×0.74 | Wet surface and reduced visibility. Applied to 22% of incidents. |
| `AMBULANCE_BASES_KM` | 3, 32, 66, 92, 110 | Five standing points across 110 km. Response time is computed from the nearest. |

### The constant that matters

`T_STABILISE` at 38–62 minutes carries most of the result. If the true figure were 20
minutes, the gap between the two policies would narrow sharply. If it were 90 minutes —
which is plausible when an accepting bed has to be found by phone at night — the gap
would widen.

We do not have a measured value for this corridor. **Nobody does, because the time is
not recorded anywhere as a single field.** It is the first thing a pilot should
instrument, and it is listed as such in `docs/LIMITS.md`. A reviewer who challenges
this number is asking the right question, and the honest answer is: this is the number
that most needs real data, and the sensitivity of the result to it is why the pilot is
worth running.

---

## Capability match

Each injury profile carries a **weighted required capability set**. For example, head
injury with altered consciousness:

```
ct 1.0 · neurosurgery 1.0 · icu_ventilated 0.8 · blood_bank 0.6
```

The match for a facility is the weighted fraction it covers at that hour:

```
match(f, injury, hour) = Σ weight[c] · has(f, c, hour)  /  Σ weight[c]
```

`has` is time-aware. The District Headquarters Hospital at Vizianagaram has a CT
scanner, but it is recorded as operating 08:00–20:00. At 02:00 that capability is
absent, and the match for a head injury falls accordingly. This is not an edge case —
it is the ordinary condition of most district facilities, and a model that ignored it
would systematically overstate night-time coverage.

A facility counts as having ventilated ICU capability only with **two or more**
ventilated beds. One bed that may already be occupied is not a capability.

---

## Probability of secondary transfer

```
p = 0.05 + 0.90 · (1 − match)^1.3  +  max(0, occupancy − 0.86) · 1.2
p = clamp(p, 0.04, 0.95)
```

| Match | p |
|---:|---:|
| 1.00 | 0.05 |
| 0.75 | 0.20 |
| 0.50 | 0.42 |
| 0.00 | 0.95 |

The exponent 1.3 gives **partial credit deliberately**. A facility with a general
surgeon, a blood bank and ventilated beds but no CT scanner still definitively manages
a share of abdominal trauma; treating it as a near-certain transfer would strawman the
baseline policy and inflate our result. The curve is gentle on purpose.

The occupancy term reflects that a fully capable unit running at 91% still refers
patients out. It is why GH60 sends only 1 of 50 severe cases to King George Hospital,
the most capable facility on the corridor and also the most congested.

---

## The objective

For each candidate facility:

```
E[definitive] = (1 − p) · t_arrival
              +      p  · ( t_arrival + t_stabilise + t_leg2 + t_handover )
```

`t_leg2` is computed to the nearest facility that *can* complete treatment, excluding
the current one.

- **Baseline policy** — current practice. Minimise `t_arrival` over facilities that
  will admit, excluding primary health centres. Crews do not take trauma to a PHC;
  modelling them as if they might would be dishonest.
- **GH60 policy, severe injuries** — minimise `E[definitive]`.
- **GH60 policy, stable injuries** — minimise `t_arrival` over facilities with
  `match ≥ 0.6`. **Stable cases are never escalated.** This is a deliberate design rule.
  A system that routed every patient to the largest hospital would be rejected by any
  EMS operator on the first day, and rightly.

---

## Triage uncertainty

The required capability set is derived from a bystander's phone description. It is a
prediction, not a diagnosis, and each profile carries a confidence between 0.64 and
0.90.

The model tests this explicitly: with probability `1 − confidence`, the true injury is
drawn as a different severe profile, and the chosen facility is re-scored against the
*true* requirement. 20% of severe cases were mis-predicted this way.

**The compliance rate did not move at all.**

This was not the expected result. The explanation is that GH60's chosen destinations
are overwhelmingly capability-*complete* facilities, which cover the true injury as
well as the predicted one. Routing to completeness absorbs triage error.

The consequence matters for the roadmap: **improving phone triage accuracy is not where
the gains are.** Capability data freshness is. That finding is reported rather than
buried because it redirects effort to the thing that actually binds.

---

## Sensitivity to stale capability data

The binding constraint. With probability `err`, the chosen facility's capability record
is stale and the patient is transferred anyway, carrying 60% of a stabilisation period
plus 22 minutes of onward travel.

| `err` | GHCR |
|---:|---:|
| 0% | 84.0% |
| 10% | 80.0% |
| 20% | 74.0% |
| 30% | **52.0%** |
| 40% | 52.0% |
| 50% | 42.0% |

A state directory records what a facility is *registered* to do. It does not record
that the neurosurgeon is on leave, the CT is awaiting a part, or the blood bank is out
of O-negative. A 30% error rate is not pessimistic.

**The honest claim is 26% → somewhere between 52% and 84%.** Never quote 84% alone.

---

## Coverage: what routing cannot fix

For a head injury at 02:00, the model computes time to the nearest capability-complete
facility from every kilometre of the corridor, in clear weather and in rain.

- **Clear:** every kilometre is within 60 minutes of definitive care. The corridor is
  adequately covered.
- **Rain:** **33 km between km 34 and km 85**, in two stretches (km 34–54 and
  km 74–85), has no capability-complete facility reachable within 60 minutes, under
  any routing policy.
- **One capability out of service:** `GET /api/coverage` takes a what-if,
  `disable=facility_id:capability`, computed without storing anything. With the CT at
  MIMS Nellimarla out of service, rain leaves **52 km uncovered in one stretch (km
  34–85)** and clear weather **40 km (km 40–79)**. The other single points of failure
  are in `LIMITS.md` §3.

This is the most useful output of the whole model and it is one that makes GH60 look
limited, which is precisely why it should be shown. Better routing cannot close that
gap. Only a trauma facility, or air transfer, can. GH60's contribution there is to say
exactly where and exactly how wide the gap is — which is a planning input, not a
dispatch one.

---

## What is not modelled

- Ambulance availability. Every incident gets a vehicle immediately. In reality it does
  not, and queuing would lengthen both policies.
- Simultaneous incidents competing for the same bed.
- Road closures, level crossings, protests, festival traffic.
- Clinical outcome. GHCR is a proxy for survival, not a measure of it. Reaching
  definitive care within the hour is strongly associated with survival; it does not
  guarantee it, and this model says nothing about what happens after handover.
- Patient or family choice of hospital, and the ability to pay. The MoRTH cashless
  scheme reduces but does not remove this.
- Air ambulance.

---

## Reproducibility

`SEED = 20261215`. `python3 build_fixtures.py` regenerates every fixture and every
figure in this repository, byte-identical, with no third-party packages. Any number
quoted in the README, the pitch deck or the interface can be traced to this script.
