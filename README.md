# GH60 — routing crash victims to care that can actually treat them

**Team Qtron** · RGUKT–IIIT Srikakulam
Road Safety Innovation Challenge & Hackathon 2027 · IIT Madras

**Live:** https://goldenhour60.vercel.app · **Code:** https://github.com/PavanSuryaChintada/GH60 · **API docs:** https://goldenhour60.vercel.app/docs

**In one line:** when a road crash call comes in, GH60 tells the 108 dispatcher which hospital the
ambulance should drive to: not the nearest one, but the one where a patient with this injury gets
treated soonest. The hospital is warned before the patient arrives, and every step is logged.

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

**Who uses it.** The demo has one sign-in page and four portals, so the whole chain can be
shown by switching accounts:

| Portal | Who | What they do in GH60 |
|---|---|---|
| **108 dispatcher** | Emergency call-taker in the 108 control room | Enters the crash, sees which hospital to send to and why, presses *Send ambulance here*, tracks every call |
| **Ambulance crew** | The crew on the vehicle | Sees where to pick up and which hospital to drive to, presses *Patient handed over* |
| **Hospital** | The receiving hospital's emergency team | Sees patients on their way, what to have ready, presses *We are ready*, keeps its own capability data current |
| **Health department** | District or state health officials | Watches results, highway gaps and the log of every send |

In a pilot, the crew would see the destination on the existing mobile data terminal and the
hospital would receive the alert through its existing channel. The portals show what each
side sees.

**GH60 suggests. The dispatcher decides.** It ranks and explains; it never overrides.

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

Stage by stage, with everything each stage reads and the console screen that shows it:

```mermaid
flowchart TB
  subgraph inputs["What the decision reads"]
    direction LR
    reg[("Facility register<br/>CT and its hours, neurosurgery, orthopaedics,<br/>general surgery, blood bank, ventilated ICU beds,<br/>burns, occupancy, last-verified date")]
    road[("NH-16 corridor<br/>anchor points, ambulance standing points,<br/>highway and feeder-road speeds")]
    prof[("Injury profiles<br/>required capability set, weights, confidence")]
  end

  subgraph s1["1 · Call"]
    intake["108 dispatcher enters the call<br/>corridor km, hour, injury, rain, person trapped<br/>Send ambulance screen"]
  end

  subgraph s2["2 · Derive"]
    req["Required capability set, with a confidence<br/>what this injury needs, never a diagnosis"]
  end

  subgraph s3["3 · Score every facility"]
    direction TB
    arr["Arrival time<br/>dispatch + response from the nearest ambulance<br/>+ on scene, longer with entrapment + transport + handover<br/>night and rain change the speeds"]
    match["Capability match, 0 to 1<br/>weighted share of the required set covered at this hour<br/>CT only inside its hours, ICU only with free ventilated beds"]
    ptr["P(secondary transfer)<br/>falls as the match rises, rises with occupancy"]
    onward["Onward facility<br/>the soonest capability-complete facility elsewhere"]
    edc["Expected time to definitive care<br/>(1 − p) · arrival + p · (arrival + stabilise + transfer + handover)"]
    match --> ptr --> edc
    arr --> edc
    onward --> edc
  end

  subgraph s4["4 · Decide"]
    direction LR
    base["Current practice<br/>nearest facility that will admit, PHCs excluded"]
    gh["GH60<br/>severe: lowest expected time to definitive care<br/>stable: nearest adequate facility"]
    verdict["Verdict<br/>agrees with current practice, or changes the destination<br/>within or outside the golden hour, both timelines<br/>Send ambulance and Compare trips screens"]
    base --> verdict
    gh --> verdict
  end

  subgraph s5["5 · Send and notify"]
    direction LR
    send["Dispatcher presses Send ambulance here<br/>logged with the time"]
    crew["Ambulance crew portal: Jobs<br/>where to pick up, where to drive"]
    bay["Hospital portal: Incoming patients<br/>and the Hospital alert: when, who, what, have ready"]
    send --> crew
    send --> bay
  end

  subgraph s6["6 · Check the whole corridor"]
    direction LR
    cov["Coverage<br/>time to definitive care from every km, clear and rain<br/>Highway gaps screen"]
    imp["Impact<br/>every incident through both policies: GHCR,<br/>mean time, P(transfer), load per facility<br/>Results screen"]
    sens["Sensitivity<br/>GHCR as capability records go stale<br/>Results and How it works screens"]
    sw["Capability edit<br/>a facility's capability changed and audited<br/>Highway gaps screen and the hospital portal"]
  end

  prof --> req
  intake --> req --> match
  intake --> arr
  road --> arr
  reg --> match
  reg -->|occupancy| ptr
  reg --> onward
  arr --> base
  edc --> gh
  verdict --> send
  edc --> cov
  verdict --> imp
  imp --> sens
  sw -->|"every decision recomputes"| reg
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

### The demo case

`POST /api/decide {"corridor_km": 48, "hour": 2, "profile": "head_injury_altered_consciousness"}`
— a head injury with altered consciousness, km 48 of NH-16, 02:00, clear weather.

| | Current practice (nearest hospital) | GH60 |
|---|---|---|
| Destination | CHC Cheepurupalli | Maharajah's Institute of Medical Sciences, Nellimarla (MIMS) |
| Ambulance arrives | 41.0 min | 58.1 min |
| Capability match | 0.0 — missing CT, neurosurgery, ventilated ICU, blood bank | 1.0 — has everything this injury needs |
| P(secondary transfer) | 0.95 | 0.05 |
| Expected time to definitive care | **114.5 min** — outside the golden hour | **58.1 min** — inside the golden hour |

Confidence in the required capability set: 0.82. On screen this reads, in whole minutes:
*"Nearest hospital: CHC Cheepurupalli. 17 min closer, but treatment starts 56 min later."*
**The ambulance that looks 17 minutes slower gets the patient treated 56 minutes sooner.**

When GH60 agrees with current practice it says so: for sample call INC-001 (km 2.8), RIMS
Srikakulam is both the nearest hospital and GH60's pick, and the screen reads *"This is also
the nearest hospital."*

### From account to account

One call, followed through all four portals:

```mermaid
sequenceDiagram
  autonumber
  actor D as 108 dispatcher
  participant G as GH60 API and model
  actor H as Hospital
  actor C as Ambulance crew
  actor S as Health department
  D->>G: Crash details - km, time, injury, rain, person trapped
  G-->>D: Send to this hospital, treated at, why, nearest-hospital comparison
  D->>D: Send ambulance here - logged as Sent with the time
  Note over H,C: The sent call shows at once in the other portals
  H->>H: Incoming patients - arrives in N min, what to have ready
  H->>H: We are ready - logged as Hospital ready with the time
  C->>C: Jobs - pick up at km, drive to the hospital
  C->>C: Patient handed over - logged as Handed over with the time
  S->>S: Log - every call, every step, with times, done steps green
  H->>G: Our hospital data - CT down or ICU full, saved and audited on the server
  G-->>D: Every call is checked again against the new data
```

Every sent call carries a three-stage tracker, shown to every portal that sees the call:

| Stage | Who completes it | Button |
|---|---|---|
| **Sent** | 108 dispatcher | *Send ambulance here* |
| **Hospital ready** | Receiving hospital | *We are ready* |
| **Handed over** | Ambulance crew | *Patient handed over* |

Each stage turns green with its time once it is done. Finished jobs, finished log rows and
sent calls in the dispatcher's list are green too.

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
npm test                                                           # 53 passed
```

`/` is the public page and `/architecture` the technical architecture. *Open portal* goes to
the sign-in page at `/console/login`; *Take the tour* signs in through the same page and
starts the tour for the dispatcher.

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

### Signing in

The sign-in page lists every demo account with its username and password. **Click an
account to sign in.** *Switch account* in the top bar goes back to the sign-in page.

| Account | Username | Password | Opens on | Menu |
|---|---|---|---|---|
| 108 dispatcher | `dispatcher` | `gh60-108` | Send ambulance, with the km 48 demo call decided | Send ambulance, Log, Compare trips, Highway gaps, Results, How it works, Hospital alert, Jury questions, About; plus *Calls* and *Tour* in the top bar |
| Ambulance crew | `crew` | `gh60-crew` | Jobs | Jobs, How it works, Jury questions, About |
| Hospital — MIMS Nellimarla | `mims` | `gh60-mims` | Incoming patients | Incoming patients, Highway gaps, How it works, Jury questions, About |
| Hospital — RIMS Srikakulam | `rims` | `gh60-rims` | Incoming patients | Same as MIMS |
| Health department | `health` | `gh60-dept` | Results | Results, Highway gaps, Log, Compare trips, How it works, Jury questions, About |

Each portal stays on its own screens; any portal can open the hospital alert for a call.
These are **demo accounts, not real security**: the passwords are printed on the page, and
a pilot would sign in through the state's own login. Only MIMS and RIMS have hospital
accounts, so a call sent to another hospital shows in no hospital portal.

The signed-in account is kept per browser tab, so two tabs can be two different accounts
side by side. The dispatch log is shared by every tab in the same browser and updates
across tabs straight away.

### The console, screen by screen

| Screen | Who sees it | What is on it |
|---|---|---|
| **Sign in** | Everyone | Username and password form; the demo accounts, one click each; *Show the flow* in four steps |
| **Send ambulance** | Dispatcher | **Step 1, Enter the crash:** *Where (km)*, *Time*, *Injury*, *Raining*, *Person trapped*, *Find hospital*; or *Or pick a sample crash* from the 60 sample calls (a picked call fills the form). **Step 2, Send the ambulance to:** the hospital, *Treated at* with *in time* or *misses the golden hour*, a chip per required capability (tick or cross), *Info checked N days ago*, the nearest-hospital line, *Why this hospital?* (what the injury needs, who has it, chance of being moved again, confidence, time step by step). **Step 3:** *Send ambulance here* and *See both trips*; once sent, a green confirmation with the tracker, *See hospital alert* and *Next call*. Beside it: the map, and *All hospitals, best first* (top three, *Show all 13 hospitals*) |
| **Calls** (bell in the top bar) | Dispatcher | *Waiting*: sample calls with no ambulance yet, serious first, with the count on the bell. *Sent*: every send with its tracker. *Open the log* |
| **Log** | Dispatcher, health department | Every send, newest first: time, call, where, injury, hospital, treated at, tracker. *Clear the log* resets it between demo runs |
| **Compare trips** | Dispatcher, health department | The same crash as two timelines, nearest hospital and GH60, against the 60-minute line. The red block is time stuck at a hospital that cannot treat the injury. *See details* opens both columns and the capability gap table |
| **Highway gaps** | Dispatcher, hospital, health department | How much of the highway has no hospital that can treat the injury in time, with the km stretches; the band map; *Weather* clear or rain; *What if a CT scanner breaks?* switches for MIMS and RIMS; tabs *Hospitals* (every facility's capability, occupancy, *Info checked*, *Edit*, *Save and re-check all crashes*, *Undo all edits*) and *Time from each km* |
| **Results** | Dispatcher, health department | *Reached care in time* (GHCR): *Nearest hospital, today*, *With GH60*, *With GH60, if 30% of hospital records are out of date*, *Saved to treatment, on average*; tabs *Where GH60 sends them*, *Time to treatment*, *Out-of-date records*, *Hospital load* |
| **How it works** | Every portal | Tabs *How it works* (the method, every constant in a sortable table) and *Where it fails* (every limit, with a risk grade); the full text of `docs/METHOD.md` and `docs/LIMITS.md` |
| **Hospital alert** | Dispatcher; opened from crew and hospital cards | What the receiving hospital sees, in large type: *When* (minutes after the call), *Who*, *What*, *Have ready* (ticks for what the hospital record lists, crosses for what it does not), and "not a diagnosis" |
| **Jury questions** | Every portal | 17 questions judges ask, each with a short answer and a link to the screen that proves it (Appendix A) |
| **About** | Every portal | What GH60 is, the demo result, a quick call form, and the list of screens |
| **Jobs** | Ambulance crew | Open jobs: pick-up km and time, injury, *Drive to* the hospital, when it gets there, *Patient handed over*, *What the hospital was told*; finished jobs under *Done*, in green |
| **Incoming patients** | Hospital | Patients sent to this hospital: *Arrives N min after the call*, injury, crash km, *We are ready*, *What to have ready*. Below, *Our hospital data*: when it was last checked and the edit form (switches for CT scanner, neurosurgery, general surgery, orthopaedics, blood bank and burns unit; CT hours; ICU beds with ventilator; how full; a reason). Saving checks every sample call again, lists the calls that now go to a different hospital, and shows the audit trail |

Every screen shows the provenance warning in the top bar: capability values are
illustrative, not verified against the state directory. If the API is unreachable, a
second banner reads `OFFLINE — SERVING COMMITTED FIXTURES` and every screen still renders.

The *Tour* (dispatcher) walks six steps of the demo path with the rest of the screen greyed
out: the answer, *Why this hospital?*, Compare trips, the CT what-if, Results, and the
provenance warning.

### How it is put together

```
apps/console/          React + Vite + TS + Tailwind + MapLibre — public page at /, console at /console
services/api/          FastAPI + SQLite — transport and persistence only
packages/gh60_core/    THE MODEL — pure functions, 22 tests
tools/                 fixture builder — imports the same model
data/                  generated fixtures: API seed + frontend offline fallback
```

Every moving part, from the browser to the model:

```mermaid
flowchart TB
  subgraph browser["Browser"]
    direction TB
    landing["Public page /<br/>Landing.tsx: hero, results strip, problem, how it works,<br/>what is different, where it fails, architecture, deployment,<br/>provenance banner. /architecture: ArchitecturePage.tsx"]
    subgraph consoleApp["Console /console, React Router basename"]
      direction TB
      login["Login.tsx<br/>sign-in form and demo accounts"]
      shell["Shell.tsx<br/>role menu, Calls bell, Switch account,<br/>provenance banner, Tour, back link to /"]
      screens["Screens<br/>Send ambulance · Log · Compare trips · Highway gaps<br/>Results · How it works · Hospital alert · Jury questions<br/>About · Jobs · Incoming patients"]
      map["MapView.tsx, MapLibre<br/>on tile or WebGL failure:<br/>CorridorDiagram.tsx on a graticule"]
      login --> shell --> screens --> map
    end
    auth[("lib/auth.ts, sessionStorage<br/>who is signed in, per tab")]
    sent[("lib/sent.ts, localStorage<br/>dispatch log and tracker,<br/>shared by every tab")]
    hooks["api/hooks.ts, TanStack Query"]
    client["api/client.ts<br/>fetch VITE_API_BASE + path"]
    snapshot[("data/console_snapshot.json<br/>bundled, read only when the API is unreachable")]
    login --> auth
    shell --> auth
    screens --> sent
    landing --> hooks
    screens --> hooks
    hooks --> client
    client -->|"network failure, OFFLINE banner"| snapshot
  end

  subgraph host["Hosting"]
    direction LR
    local["Local<br/>Vite :5173, uvicorn :8000"]
    vercel["Vercel services, vercel.json<br/>/api/*, /docs, /openapi.json to the api service<br/>everything else to the console service, static dist/"]
  end

  client -->|"HTTP, JSON"| host

  subgraph api["services/api: FastAPI, transport and persistence only"]
    direction TB
    ref["Reference<br/>GET /api/constants, /api/corridor<br/>/api/facilities, /api/facilities/{id}<br/>/api/injury-profiles, /api/incidents, /api/incidents/{id}"]
    dec["Decision<br/>POST /api/decide, GET /api/incidents/{id}/decision<br/>PATCH /api/facilities/{id}/capability, POST /api/reset<br/>GET /api/prearrival/{id}"]
    ana["Analysis<br/>GET /api/coverage, ?disable= is a what-if, never stored<br/>GET /api/impact, GET /api/sensitivity"]
    dbpy["db.py, plain sqlite3, no ORM<br/>init_db creates and seeds on first boot"]
    ref --> dbpy
    dec --> dbpy
    ana --> dbpy
  end

  host --> api

  sqlite[("SQLite gh60.db, /tmp/gh60.db on Vercel<br/>corridor, corridor_anchor, facility, injury_profile, incident<br/>capability_change audit, decision, prearrival_notice")]
  dbpy <--> sqlite

  subgraph core["packages/gh60_core: THE MODEL, stdlib only, pure functions"]
    direction LR
    consts["constants.py<br/>speeds, scene and handover times,<br/>transfer curve, golden hour, seed"]
    profiles["profiles.py<br/>injury profile to required capability set"]
    model["model.py<br/>capability_match, p_transfer, arrival_min<br/>expected_definitive_min, rank<br/>baseline_choice, gh60_choice, decide"]
    consts --> model
    profiles --> model
  end

  api -->|imports| core

  subgraph build["Offline build: run by hand, output committed"]
    direction TB
    fixtures["tools/build_fixtures.py<br/>deterministic, seeded"]
    data[("data/*.json<br/>corridor, facilities, injury_profiles, incidents<br/>results, desert, summary")]
    snaptool["tools/build_console_snapshot.py<br/>runs the API in-process on a fresh database"]
    fixtures --> data
  end

  fixtures -->|imports| core
  data -->|seed| dbpy
  snaptool -->|"every call the console makes"| api
  snaptool -->|writes| snapshot

  subgraph tests["Tests"]
    direction LR
    pyt["pytest: 22 model + 25 API<br/>headline figures pinned, snapshot drift check"]
    vit["vitest: 53 console<br/>offline mode, 84% never without 52%, tour, public page,<br/>sign-in, portals, the flow across accounts"]
  end
  pyt -.-> core
  pyt -.-> api
  vit -.-> browser
```

**The routing model exists once, in `packages/gh60_core`, and everything imports it.**
The fixture builder imports it, the API imports it, the frontend calls the API rather
than reimplementing it. Two copies of a model drift, and when they drift the numbers in
a pitch deck stop matching the running system. Full detail in `docs/ARCHITECTURE.md`.

The console falls back to the committed fixtures with an explicit `OFFLINE` banner if
the API is unreachable, so the demo survives a dead network. To check it: `npm run build
&& npm run preview` in `apps/console`, stop the API, reload. Every screen still renders;
only a call outside the fixtures says it needs the live API, and editing a hospital says
it needs the live server.

---

## 5. Data and components

| File | What it holds | Provenance |
|---|---|---|
| `data/corridor.json` | NH-16 Srikakulam–Visakhapatnam, 110 km, anchor points | Illustrative alignment |
| `data/facilities.json` | 13 facilities, capability vectors, occupancy, last-verified | **Names real and publicly listed. Capability values illustrative.** |
| `data/injury_profiles.json` | 8 injury profiles → required capability sets | Constructed from trauma capability requirements |
| `data/incidents.json` | 60 incidents, clustered around 11 crash-prone points along the corridor | Synthetic, seeded |
| `data/results.json` | Per-incident ranking under both policies | Computed |
| `data/desert.json` | Per-km time to definitive care, clear and rain | Computed |
| `data/summary.json` | Headline figures, sensitivity, model constants | Computed |
| `data/console_snapshot.json` | Every API response the console reads, for the seeded state | Captured from the API; a test fails if it is stale |
| Browser `localStorage` (`gh60.sent`) | The dispatch log: each send, its hospital, and the time of each step | Created by button presses in the demo |
| Browser `sessionStorage` (`gh60.user`) | Which demo account is signed in, per tab | Demo sign-in |

**The 13 facilities**, by their km marker along the corridor: RIMS Srikakulam (km 3), Area
Hospital Narasannapeta (km 4), CHC Etcherla (km 12), CHC Ranastalam (km 32), ESI Hospital
Pydibhimavaram (km 41), CHC Cheepurupalli (km 55), Maharajah's Institute of Medical Sciences
Nellimarla (km 62), District Headquarters Hospital Vizianagaram (km 66), CHC Kothavalasa (km 78),
PHC Anandapuram (km 92), Seven Hills Hospital Visakhapatnam (km 104), Apollo Hospitals Health City
Visakhapatnam (km 106), King George Hospital Visakhapatnam (km 110). Each shows when its
information was last checked: 19 to 26 days ago for the Visakhapatnam hospitals, 203 days ago
for the CHCs and the PHC. Older records look less trustworthy on screen.

**The 8 injury profiles:** head injury with altered consciousness; polytrauma with unstable
vitals; chest injury with respiratory distress; blunt abdominal trauma with shock; suspected
spinal injury with deficit; open long-bone fractures; major burns (vehicle fire); isolated limb
injury, stable.

**The capability values are illustrative.** They were constructed to reflect typical
facility tiers and are **not verified** against the Andhra Pradesh state health
directory. Every record carries this provenance and the interface displays it
persistently. We would rather be marked down for synthetic data than be caught
presenting it as real.

**The dispatch log is kept in the browser.** It works offline, and the hosted API's SQLite
database is per server instance, so a record written there could vanish between requests. The
schema already has the tables a pilot would write it to: `decision` and `prearrival_notice`
(with acknowledgement). Hospital capability edits are already written to the server's
`capability_change` audit table: what changed, the old and new value, by whom, when and why.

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
| Mean time saved to definitive care | — | 43.1 min |
| Mean P(secondary transfer) | 0.68 | 0.05 |
| Severe cases landing at a CHC with no CT, no surgeon, no blood bank | 33 of 50 | 0 of 50 |
| Severe cases sent to KGH (already at 91% occupancy) | 4 of 50 | 1 of 50 |
| Distinct destinations used | 8 | 4 |

Where the severe cases go. Current practice: CHC Kothavalasa 11, CHC Cheepurupalli 8, CHC
Ranastalam 8, CHC Etcherla 6, Seven Hills 5, RIMS Srikakulam 4, KGH 4, ESI Pydibhimavaram 4.
GH60: RIMS Srikakulam 19, MIMS Nellimarla 16, Seven Hills 14, KGH 1.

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
| 40% | 52.0% |
| 50% | 42.0% |

A state directory records what a facility is *registered* to do, not what it can do at
03:00 on a Sunday with the neurosurgeon off duty. At a realistic 30% error rate the
compliance rate falls from 84% to 52%. **The honest claim is 26% → somewhere between
52% and 84%, and the width of that band is the strongest argument for a pilot.** The
figures 84% and 52% must always be quoted together. This is also why the hospital portal
lets each hospital keep its own record current.

**Routing cannot fix geography.** In rain, **33 km of NH-16 between km 34 and km 85**,
in two stretches (km 34–54 and km 74–85), has no capability-complete facility reachable
within 60 minutes under *any* routing policy. In clear weather that gap closes. GH60
cannot solve those stretches — it can only show, precisely, where a trauma facility
needs to exist.

**One facility holds the middle of the corridor.** The two stretches are separate only
because MIMS Nellimarla covers km 55–73. With its CT scanner out of service they merge
into **one 52 km gap (km 34–85)**, and clear weather, fully covered today, opens a 40 km
gap (km 40–79). Its neurosurgery, blood bank or ventilated ICU has the same effect in rain,
and RIMS Srikakulam does the same at the north end (its CT out: 64 km uncovered in rain,
km 0–1, km 5–54 and km 74–85; 22 km in clear weather, km 9–30). It is a property of the
corridor, not one unlucky hospital. The Highway gaps screen has the what-if for both; detail
in `docs/LIMITS.md` §3.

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
| Live site | https://goldenhour60.vercel.app |
| Console sign-in | https://goldenhour60.vercel.app/console/login |
| Technical architecture | https://goldenhour60.vercel.app/architecture |
| API, interactive docs | https://goldenhour60.vercel.app/docs |
| Source code | https://github.com/PavanSuryaChintada/GH60 |
| Demo video (≤2 min) | _to be added before submission_ |
| Pitch deck (PDF) | `GH60-Pitch.pdf`, submitted alongside |
| Idea submission | `GH60-Idea-Submission.pdf`, submitted alongside |

### Demo script — about two minutes

1. Open the live site, press *Open portal*, click **108 dispatcher**. The console opens on the
   km 48 head-injury call, already decided: *Send the ambulance to* MIMS Nellimarla, treated at
   58 min, in time.
2. Read the line under it: the nearest hospital, CHC Cheepurupalli, is 17 min closer, but
   treatment starts 56 min later. Press *Why this hospital?*: CHC Cheepurupalli has none of
   what this injury needs.
3. Press *See both trips*: the red block is 50 minutes stuck at a hospital that cannot treat
   the injury.
4. Back on *Send ambulance*, press **Send ambulance here**. The steps turn green and the
   tracker shows *Sent*.
5. In a second tab, sign in as **Hospital — MIMS Nellimarla**. The patient is under *Incoming
   patients*. Press **We are ready**. The first tab shows *Hospital ready* in green.
6. Sign in as **Ambulance crew**. The job says where to drive. Press **Patient handed over**.
7. Sign in as **Health department**, open *Log*: every step, with its time, in green.
8. Open *Highway gaps*, weather *rain*: 33 km with no hospital that can treat in time. Switch
   off the CT at MIMS Nellimarla: 52 km.
9. Open *Results*: 26% today, 84% with GH60, and 52% if 30% of hospital records are out of
   date. The three figures always appear together.
10. End on *How it works → Where it fails*, or on *Jury questions* for the Q&A.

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

---

## Appendix A — Jury questions, answered

The same questions are on the console's *Jury questions* screen, where every figure is read
live from the API and each answer links to the screen that proves it.

1. **What problem are you solving?** Today the ambulance goes to the nearest hospital. For a
   serious injury that is often a small health centre with no scanner or surgeon, so the
   patient is moved again and loses the golden hour. Under today's rule, 33 of 50 serious
   crashes on this highway land at a community health centre.
2. **How much does it help?** Patients reaching treatment within the golden hour: 26.0% today,
   84.0% with GH60, and 52.0% with GH60 if 30% of hospital records are out of date. Average
   time to treatment falls from 91.9 to 48.8 min.
3. **Why drive past a closer hospital?** Crash at km 48, 02:00, head injury. CHC Cheepurupalli
   is 17 min closer, but it has no CT, neurosurgery, ventilated ICU or blood bank, so the
   patient waits and is moved again. Treatment starts 56 min sooner at MIMS Nellimarla.
4. **Does GH60 diagnose the patient?** No. It takes what the caller describes, works out what
   that injury needs (scanner, surgeon, blood, ICU), says how sure it is, and ranks hospitals
   by who has it. It never names a diagnosis.
5. **Who makes the final decision?** The dispatcher. GH60 suggests and shows why. It picks the
   same hospital as today in 10 of 50 serious cases (20.0%). A system that changed every
   decision would be suspect.
6. **Is the hospital data real?** Not yet. The hospital names are real; what each can do is
   illustrative, not checked against the Andhra Pradesh state health directory, and every
   screen says so. A pilot starts by verifying it with the state.
7. **What if the hospital data is wrong or out of date?** Every hospital shows when its info
   was last checked. If 30% of records are wrong, GH60 still gets 52.0% of patients there in
   time, against 26.0% today. A hospital can update its own record in its portal, and every
   call is checked again.
8. **What happens in rain and at night?** Rain slows the ambulance. In rain, 33 km of this
   highway (km 34–54 and km 74–85) is too far from any hospital that can treat a head injury
   with altered consciousness in time, whichever one the ambulance picks. Better routing
   cannot fix that; it shows where a trauma centre should go. At night the roads are emptier,
   but a scanner with day hours is closed, and GH60 checks that: the CT at District
   Headquarters Hospital, Vizianagaram works 08:00–20:00.
9. **What if a CT scanner breaks?** Switch off the CT at MIMS Nellimarla and the rain gap grows
   from 33 km to 52 km (km 34–85). One scanner holds up that much of the road.
10. **What if the best hospital is full?** How full a hospital is counts in the ranking. King
    George Hospital, Visakhapatnam is 91% full, so GH60 sends it 1 of 50 serious cases.
11. **What if the internet or the server goes down?** The console keeps working on saved data
    and says OFFLINE at the top. It never shows a blank screen and never pretends to be live.
12. **How does the hospital know the patient is coming?** When the dispatcher sends the
    ambulance, the hospital sees the patient under *Incoming patients* and gets an alert:
    when the patient arrives, what happened, and what to have ready. It presses *We are
    ready*, and the dispatcher sees it.
13. **Can it handle many calls at once?** Yes. Waiting calls sit under *Calls* at the top.
    Open one, send the ambulance, press *Next call*. Each send is written to the log with the
    time and the hospital, and each later step with its own time.
14. **How would this work in a real 108 control room?** GH60 is one API call. The 108 dispatch
    software sends the crash details and gets back the ranked hospitals with the reasons. It
    sits inside the existing console; nobody learns a new tool.
15. **Can we check your numbers ourselves?** Yes. One script rebuilds all the data from
    scratch, and the tests pin every headline figure. Clone the repository and run the tests;
    section 4 has the exact commands.
16. **Where does GH60 fail?** We list it ourselves: out-of-date hospital data, night, rain,
    rural roads, and gaps that no routing can close (`docs/LIMITS.md`).
17. **How is this different from a maps app?** A maps app finds the fastest road to a place
    you choose. GH60 chooses the place: the hospital that can actually treat this injury, and
    then counts the drive.

---

## Appendix B — For the pitch deck and the written document

This README is the single source for the deck and the document. Use its figures exactly;
do not round them, and do not add figures that are not here.

**Suggested deck, 12 slides**

1. Title — GH60: routing crash victims to care that can actually treat them. Team Qtron,
   RGUKT–IIIT Srikakulam. Road Safety Innovation Challenge & Hackathon 2027, IIT Madras.
2. The problem — victims reach *a* hospital fast (85.7% within one hour); they reach the wrong
   one. Nobody chooses the destination.
3. What GH60 does — the four things in section 2; GH60 suggests, the dispatcher decides.
4. How it decides — the CALL → DERIVE → RANK → DISPATCH line and the ranking objective.
5. The demo case — the km 48 table: 17 min closer, 56 min later to treatment.
6. The flow across accounts — dispatcher, hospital, ambulance crew, health department; the
   three-stage tracker (Sent, Hospital ready, Handed over).
7. Results — 26% → 84%, falling to 52% when 30% of records are stale; 91.9 → 48.8 min; 33 of
   50 severe cases at a CHC today, 0 with GH60; agrees with current practice in 10 of 50.
8. Where it fails — stale data (the sensitivity table), the 33 km rain gap, the CT at MIMS
   holding the middle of the corridor (52 km).
9. Architecture — one model in `packages/gh60_core`, FastAPI + SQLite, React console,
   offline fallback, Vercel.
10. Data and honesty — real hospital names, illustrative capability values, provenance on
    every screen; production source is the HFR registry and the state directory.
11. Pilot path — verify the capability data with the state, put GH60 inside the 108 console as
    one API call, log sends to the server tables the schema already has.
12. Close — the ambulance that looks 17 minutes slower gets the patient treated 56 minutes
    sooner. Live link, repository link, team.

**Suggested document outline:** follow sections 1 to 8 of this README in order, then the
Evidence list, then Appendix A as the Q&A.

**Rules the deck and the document must keep**

- **84% never appears without 52%.** The three figures travel together: 26% today, 84% with
  GH60, 52% with 30% stale data.
- Use the exact figures in this README. Never "about 40 minutes saved": the figure is 43.1 min.
- **The capability data is illustrative**, not verified. Say so wherever capability appears.
- **GH60 does not diagnose.** It derives a required capability set with a confidence. Never
  write "triage score", "severity score" or "AI prediction".
- Use these terms: *definitive care*, *Golden Hour Compliance Rate (GHCR)*, *capability match*,
  *secondary transfer*, *required capability set*, *current practice*. The console uses plain
  words for the same things: *Treated at* (expected time to definitive care), *in time*
  (inside the golden hour), *Nearest hospital* (current practice), *chance moved again*
  (P(secondary transfer)), *Reached care in time* (GHCR).
- The demo **does not contact real ambulances or hospitals**, the sign-in is **demo accounts,
  not real security**, and the incidents are **synthetic**. Do not present any of them as live.
- Show where GH60 agrees with current practice (10 of 50) as well as where it changes the
  decision.
- Design: no gradients, no glow, no drop shadows, no emoji, square corners (2px at most).
  Colour carries meaning only: green inside the golden hour or done, red outside it, blue for
  GH60 and its choice, grey for current practice, amber for stale data. IBM Plex type.
