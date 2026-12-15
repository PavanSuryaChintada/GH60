# GH60 — where this fails

The hackathon brief asks teams to report results honestly and to state where a solution
fails, including in hard conditions such as night, rain and rural roads. This document
is that answer, and it is built into the product as a screen rather than kept in a
footnote.

Everything here is a real limitation found by running the model, not a ritual
disclaimer. They are ordered by how much they threaten the claim.

---

## 1. Stale capability data is the binding constraint

**The problem.** A state directory records what a facility is *registered* to do. It
does not record that the neurosurgeon is on leave, that the CT scanner is awaiting a
part, that the blood bank is out of O-negative, or that the two ventilated beds are
both occupied. GH60's entire advantage comes from knowing what a facility can actually
do, and that is exactly the data nobody currently maintains.

**What it costs.**

| Share of capability records wrong | GHCR |
|---:|---:|
| 0% | 84.0% |
| 10% | 80.0% |
| 20% | 74.0% |
| 30% | **52.0%** |
| 50% | 42.0% |

A 30% error rate is not pessimistic for self-reported facility data.

**The honest claim is therefore 26% → somewhere between 52% and 84%**, and the width of
that band is the single strongest argument for running a pilot rather than asserting a
number. Never quote 84% without 52%.

**What we do about it.** Capability is a mutable parameter with a last-verified date,
not a constant. The interface shows freshness per facility and the API exposes
`PATCH /api/facilities/{id}/capability` so the effect of any change is immediately
visible. That does not fix the data; it makes the system's dependence on it honest and
testable.

---

## 2. The most consequential constant is not measured

`T_STABILISE` — time spent at a facility that cannot complete treatment, before the
patient moves on — is set to 38–62 minutes and carries most of the gap between the two
policies.

We do not have a measured value for this corridor. **Nobody does**, because the
interval is not recorded anywhere as a single field: it spans a hospital's arrival log,
a referral note and an ambulance dispatch record, and no one system holds all three.

If the true figure were 20 minutes the advantage would narrow sharply. If it were 90 —
plausible when an accepting bed has to be found by phone at 02:00 — it would widen.
Instrumenting this is the first thing a pilot should do, and a reviewer who challenges
this number is asking exactly the right question.

---

## 3. Routing cannot fix geography

In rain, **33 km of NH-16 between km 34 and km 85**, in two stretches (km 34–54 and
km 74–85), has no capability-complete facility reachable within 60 minutes under *any*
routing policy. In clear weather the
corridor is fully covered; rain tips it into failure.

**One facility holds the middle of the corridor.** The two stretches are separate
because of Maharajah's Institute of Medical Sciences, Nellimarla (MIMS): between them,
km 55–73 is within the golden hour of MIMS and of nothing else. Take any one of the four
capabilities a head injury needs out of service there (CT, neurosurgery, blood bank or
ventilated ICU) and the rain gaps merge into **52 km, one stretch, km 34–85**. Its CT or
its neurosurgery alone also opens a **40 km gap in clear weather (km 40–79)** where there
was none. Removing MIMS entirely gives the same 52 km in rain. RIMS Srikakulam plays the
same role at the north end: with its CT out of service, 22 km are uncovered in clear
weather (km 9–30) and 64 km in rain.

Coverage for a head injury at night therefore rests on single facilities, and in the
middle of the corridor on a single CT scanner and a single neurosurgery service. That is
a resilience finding, not a routing one: it says where a second scanner or a standing
backup arrangement buys the most. The Corridor screen shows both: put the CT out of
service at MIMS and the two gaps merge; at RIMS and the north end opens. Every case here is reproducible without changing
stored data: `GET /api/coverage?condition=rain&disable=mims-nlm:neurosurgery`, for any
`facility_id:capability`. Figures are for a head injury at 02:00, the coverage default.

GH60 cannot help that stretch. What it can do is say precisely where the gap is and how
wide — which is a facility-planning input, not a dispatch one. Presenting routing as a
substitute for a trauma centre would be dishonest, and the coverage screen exists to
prevent us from doing that accidentally.

---

## 4. Phone triage is a prediction, not a diagnosis

The required capability set is derived from what a bystander says on a phone.
Confidence runs 0.64 to 0.90 depending on the profile; the spinal-injury profile is the
weakest.

GH60 never outputs a diagnosis, and the interface must never imply one. It outputs a
capability requirement with a confidence, and when confidence is low the ranking
naturally favours facilities that cover more.

**A result we did not expect:** mis-predicting 20% of severe cases did not move the
compliance rate at all, because GH60's chosen destinations are overwhelmingly
capability-*complete* and cover the true injury as well as the predicted one. Routing to
completeness absorbs triage error. The consequence for the roadmap is that improving
phone triage is **not** where the gains are. Data freshness is.

---

## 5. What the model does not include

- **Ambulance availability.** Every incident gets a vehicle immediately. In reality it
  does not. Queuing would lengthen both policies, and plausibly the GH60 policy more,
  because longer transports keep vehicles out of service for longer. This is a real
  risk to the claim and is listed first among the roadmap items.
- **Simultaneous incidents** competing for the same bed or the same surgeon.
- **Road closures, level crossings, protests, festival traffic.**
- **Clinical outcome.** GHCR is a proxy for survival, not a measure of it. Reaching
  definitive care within the hour is strongly associated with survival; it does not
  guarantee it, and this model says nothing about what happens after handover.
- **Patient and family choice**, and ability to pay. The MoRTH cashless scheme reduces
  this but does not remove it: families redirect ambulances, and they are entitled to.
- **Air ambulance.**

---

## 6. The data in this proof of concept is illustrative

Facility **names** are real and publicly listed. Facility **capability values are
constructed** to reflect typical tier staffing and are **not verified** against the
Andhra Pradesh state health directory. The incident set is synthetic, generated from a
fixed seed.

We would rather be marked down for synthetic data than be caught presenting it as real.
Every record carries its provenance and the interface displays it persistently.

---

## 7. Deployment risks we have not solved

- **Who is accountable for the recommendation?** If GH60 suggests a facility and the
  outcome is poor, the liability question is unresolved. Our position is that GH60
  advises and the dispatcher decides, and the interface is built that way — it ranks and
  explains, it does not auto-assign. That is a design stance, not a legal answer.
- **Hospitals may refuse.** A recommended facility can decline the patient on arrival.
  Pre-arrival notification is intended to catch that before the ambulance leaves, but
  that only works once receiving units actually answer it.
- **Private facilities and payment.** Several capability-complete facilities on this
  corridor are private. The MoRTH cashless scheme covers empanelled hospitals up to
  ₹1,50,000 for seven days, which helps, but routing a patient to a private hospital
  carries questions a pilot must settle in writing before the first live call.
- **The capability audit does not scale with code.** Adding a district means surveying
  its facilities. That scales with people, and we should not pretend otherwise.

---

## 8. What would change our mind

Stated plainly, because a project that cannot say what would falsify it is not making a
claim.

- If measured `T_STABILISE` on this corridor turned out to be under 25 minutes, the
  advantage would be small enough that better capability *signposting* would beat
  dynamic routing, and we should build that instead.
- If a pilot found capability records were wrong more than about 40% of the time and
  could not be improved, GHCR would sit near the baseline and the approach would not
  justify deployment until the data layer was fixed first.
- If ambulance availability turned out to be the dominant constraint rather than
  destination choice, the right intervention would be more vehicles and better standing
  points, not this.
