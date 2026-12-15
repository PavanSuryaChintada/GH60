# GH60 — routing crash victims to care that can actually treat them

**Team Qtron** · RGUKT–IIIT Srikakulam
Road Safety Innovation Challenge & Hackathon 2027 · IIT Madras

---

## 1. Theme and problem

**Theme 3 — Emergency care that saves crash victims.**

When someone is critically injured on an Indian highway, the ambulance drives to the
*nearest* hospital. The nearest hospital is very often a community health centre with
no CT scanner, no surgeon on duty, no blood bank and no ventilated bed. The patient is
stabilised, a referral is arranged, and they are moved again — and that second journey
consumes the rest of the golden hour.

The problem is not that victims fail to reach a hospital. A prospective study of 665
crash victims found **85.7% reached their first health facility within one hour**. The
problem is that the first facility frequently cannot treat the injury, so the clock
that matters — time to *definitive* care — keeps running.

**Nobody is choosing the destination. GH60 chooses the destination.**

---

## 2. Solution overview

GH60 is a destination decision layer that sits inside an existing ambulance dispatch
console. When a crash call comes in, it ranks every reachable facility by **expected
time to definitive care**, not by distance, and tells the dispatcher where to send the
vehicle.

It does four things:

1. **Scores facility capability.** Each facility carries a capability vector — CT and
   its operating hours, neurosurgery, orthopaedics, general surgery, blood bank,
   ventilated ICU beds, burns, current occupancy — with a last-verified date.
2. **Derives a required capability set.** From the mechanism and visible signs the
   caller describes, GH60 produces what this injury *needs*, with a confidence. It
   never produces a diagnosis.
3. **Costs the secondary transfer.** For every candidate it estimates the probability
   the patient gets stabilised and moved on, and folds the cost of that second journey
   into the ranking. This is the number that changes the decision.
4. **Notifies the receiving bay.** The chosen trauma team sees the patient profile and
   ETA before the ambulance arrives.

**Who uses it:** the 108 emergency dispatcher, at the moment of vehicle assignment.
The ambulance crew sees the destination on the existing mobile data terminal. The
receiving hospital sees the pre-arrival notification.

---

## 3. How it works

```
  CALL                DERIVE                 RANK                  DISPATCH
  ─────               ──────                 ────                  ────────
  location       →    required          →    for each facility →   destination
  mechanism           capability set         arrival time          + pre-arrival
  visible signs       + confidence           P(transfer)             notification
  time, weather                              expected time to
                                             definitive care
```

The ranking objective, for every candidate facility *f*:

```
E[definitive] = (1 − p) · t_arrival(f)
              +      p  · ( t_arrival(f) + t_stabilise + t_leg2 + t_handover )

      where p = P(secondary transfer | injury, facility, hour)
```

`p` falls out of the capability match — the weighted fraction of the required
capability set the facility covers at that hour — adjusted for occupancy. A facility
that covers everything and has beds has `p ≈ 0.05`. A CHC facing a head injury has
`p ≈ 0.95`.

The baseline it is compared against is **current practice**: nearest facility that will
admit, excluding primary health centres. Modelling the baseline as "nearest of
anything" would be a strawman and is deliberately avoided.

Full model, every constant and its justification: `docs/METHOD.md`.
Architecture: `docs/ARCHITECTURE.md`.

---

## 4. Setup and run

Python 3.10+ and Node 18+. **No Docker, no Postgres, no API keys, no network at run
time.** The database creates and seeds itself on first boot.

```bash
# 1. backend
pip install -r services/api/requirements.txt
python3 -m pytest packages/gh60_core/tests services/api/tests -q   # 47 passed
python3 -m uvicorn services.api.main:app --port 8000               # /docs for the API

# 2. frontend, second terminal
cd apps/console && npm install && npm run dev                      # localhost:5173
npm test                                                           # 32 passed
```

`/` is the public page; *Open portal* opens the console at `/console`, and *Take the tour* opens it with the tour running.

Verify in one command:

```bash
curl -s localhost:8000/api/impact | python3 -m json.tool | head
# ghcr_baseline_pct 26.0, ghcr_gh60_pct 84.0
```

To regenerate the dataset from the model (optional — the output is committed):

```bash
python3 tools/build_fixtures.py          # deterministic, stdlib only, SEED = 20261215
python3 tools/build_console_snapshot.py  # then the console's offline copy of every API response
```

Re-running reproduces the identical dataset and the identical headline figures.

### How it is put together

```
apps/console/          React + Vite + TS + Tailwind + MapLibre — Home and six screens
services/api/          FastAPI + SQLite — transport and persistence only
packages/gh60_core/    THE MODEL — pure functions, 22 tests
tools/                 fixture builder — imports the same model
data/                  generated fixtures: API seed + frontend offline fallback
```

**The routing model exists once, in `packages/gh60_core`, and everything imports it.**
The fixture builder imports it, the API imports it, the frontend calls the API rather
than reimplementing it. Two copies of a model drift, and when they drift the numbers in
a pitch deck stop matching the running system. Full detail in `docs/ARCHITECTURE.md`.

The console falls back to the committed fixtures with an explicit `OFFLINE` banner if
the API is unreachable, so the demo survives a dead network. To check it: `npm run build
&& npm run preview` in `apps/console`, stop the API, reload. Every screen still renders;
only a call outside the fixtures says it needs the live API.

---

## 5. Data and components

| File | What it holds | Provenance |
|---|---|---|
| `data/corridor.json` | NH-16 Srikakulam–Visakhapatnam, 110 km, anchor points | Illustrative alignment |
| `data/facilities.json` | 13 facilities, capability vectors, occupancy, last-verified | **Names real and publicly listed. Capability values illustrative.** |
| `data/injury_profiles.json` | 8 injury profiles → required capability sets | Constructed from trauma capability requirements |
| `data/incidents.json` | 60 incidents, clustered at 11 corridor points | Synthetic, seeded |
| `data/results.json` | Per-incident ranking under both policies | Computed |
| `data/desert.json` | Per-km time to definitive care, clear and rain | Computed |
| `data/summary.json` | Headline figures, sensitivity, model constants | Computed |
| `data/console_snapshot.json` | Every API response the console reads, for the seeded state | Captured from the API; a test fails if it is stale |

**The capability values are illustrative.** They were constructed to reflect typical
facility tiers and are **not verified** against the Andhra Pradesh state health
directory. Every record carries this provenance and the interface displays it
persistently. We would rather be marked down for synthetic data than be caught
presenting it as real.

In deployment this layer is not invented. The Ministry of Road Transport & Highways
pilot scheme for cashless treatment of road accident victims already maintains an
empanelled-hospital list keyed to **Health Facility Registry (HFR) IDs**, with Ayushman
Bharat PM-JAY hospitals deemed empanelled. That registry, plus the state directory, is
the production source for the capability layer.

Cost of components: zero. OpenStreetMap road graph, HFR facility registry, state health
directory. No sensors, no vehicle hardware, no proprietary data.

---

## 6. Results

Run over the 60-incident set (50 severe, 10 stable) on the NH-16 corridor.

| Measure | Current practice | GH60 |
|---|---:|---:|
| **Golden Hour Compliance Rate** (severe, n=50) | **26.0%** | **84.0%** |
| Mean time to definitive care | 91.9 min | 48.8 min |
| Mean P(secondary transfer) | 0.68 | 0.05 |
| Severe cases landing at a CHC with no CT, no surgeon, no blood bank | 33 of 50 | 0 of 50 |
| Severe cases sent to KGH (already at 91% occupancy) | 4 of 50 | 1 of 50 |
| Distinct destinations used | 8 | 4 |

**GH60 agrees with current practice in 10 of 50 severe cases (20%).** It changes the
destination in the other 40. A system that overrode every decision would be suspect.

### Where it fails

**Stale capability data is the binding constraint, and it is severe.**

| Share of capability records wrong | GHCR |
|---:|---:|
| 0% | 84.0% |
| 10% | 80.0% |
| 20% | 74.0% |
| 30% | **52.0%** |
| 50% | 42.0% |

A state directory records what a facility is *registered* to do, not what it can do at
03:00 on a Sunday with the neurosurgeon off duty. At a realistic 30% error rate the
compliance rate falls from 84% to 52%. **The honest claim is 26% → somewhere between
52% and 84%, and the width of that band is the strongest argument for a pilot.** The
figures 84% and 52% must always be quoted together.

**Routing cannot fix geography.** In rain, **33 km of NH-16 between km 34 and km 85**,
in two stretches (km 34–54 and km 74–85), has no capability-complete facility reachable
within 60 minutes under *any* routing policy. In clear weather that gap closes. GH60
cannot solve those stretches — it can only show, precisely, where a trauma facility
needs to exist.

**One facility holds the middle of the corridor.** The two stretches are separate only
because MIMS Nellimarla covers km 55–73. With its CT scanner out of service they merge
into **one 52 km gap (km 34–85)**, and clear weather, fully covered today, opens a 40 km
gap. Its neurosurgery, blood bank or ventilated ICU has the same effect in rain, and RIMS
Srikakulam does the same at the north end (its CT out: 22 km uncovered in clear weather).
It is a property of the corridor, not one unlucky hospital. The Corridor screen has the
what-if for both; detail in `docs/LIMITS.md` §3.

**Triage error is absorbed, which we did not expect.** 20% of severe cases were
mis-predicted from the phone description, yet the compliance rate did not move. Routing
to a capability-*complete* facility covers the true injury as well as the predicted one.
This is a genuine result from the model, and it means phone-triage accuracy is not the
bottleneck. Capability data freshness is.

Every limitation, including the ones not listed here: `docs/LIMITS.md`.

---

## 7. Demo and pitch links

| Item | Link |
|---|---|
| Demo video (≤2 min) | _to be added before submission_ |
| Pitch deck (PDF) | `GH60-Pitch.pdf`, submitted alongside |
| Idea submission | `GH60-Idea-Submission.pdf`, submitted alongside |

---

## 8. Team

**Qtron** — RGUKT–IIIT Srikakulam, Andhra Pradesh.

| Member | Role |
|---|---|
| **Chintada Pavan Surya** | Team lead. Problem framing, routing model, capability and transfer-cost formulation, evidence review. |
| **Divya Pyla** | Frontend engineering — dispatch console, corridor coverage and impact screens, map layers. |
| **Ramya Sri Pallati** | Data layer — facility capability schema, incident set, validation and tests; design system and limits screen. |

The team is based on this corridor. NH-16 between Srikakulam and Visakhapatnam is the
road we travel, which is why it is the road we modelled.

---

## Evidence

1. **Ministry of Road Transport & Highways**, *Guidelines for the Pilot Scheme for
   Cashless Treatment of Road Accident Victims* — ₹1,50,000 per victim per accident for
   up to 7 days; treatment at hospitals empanelled via Health Facility Registry ID;
   clause 7.6 provides for non-empanelled hospitals to refer victims onward; victims
   first hospitalised more than 24 hours after the crash are ineligible. Cites the Law
   Commission's view that **at least 50% of road fatalities could be averted** with
   golden-hour admission.
2. **Prospective study of 665 road crash victims, Aligarh** — **85.7% reached their
   first health facility within one hour**; only 3 of 665 received any care at the crash
   site; 20.7% of referred patients reported a delay in referral.
   [PMC7380813](https://pmc.ncbi.nlm.nih.gov/articles/PMC7380813/)
3. **Level-1 trauma centre, New Delhi, 4,692 trauma patients (2013–2015)** — **49.1%
   arrived as referrals** from another facility.
   [PMC6557059](https://pmc.ncbi.nlm.nih.gov/articles/PMC6557059)
4. **MoRTH road accident statistics, 2024** (as cited in the hackathon problem
   statement) — rural areas account for 70.8% of road deaths; two-wheeler occupants
   46.2% and pedestrians 20.6% of fatalities; crash severity 36.3 deaths per 100
   accidents, up from 21.6 in 2005.
5. **Section 2(12-A), Motor Vehicles Act** defines the golden hour in statute.

**A note on a figure we chose not to lead with.** The claim that "over 80% of Indian
road crash victims receive no emergency care within the first hour" is widely repeated
and appears in peer-reviewed literature, but we could not trace it to a primary source —
the papers that cite it give none. We have not used it as evidence. Source 2 above,
which is traceable and points in the opposite direction on reaching *a* facility, is a
better foundation for this problem and a sharper one: victims do reach hospitals
quickly. They reach the wrong ones.
