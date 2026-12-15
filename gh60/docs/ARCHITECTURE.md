# GH60 — architecture

Two architectures are described here. The first is the working proof of concept. The
second is what it becomes in a pilot deployment. They are separated deliberately,
because conflating them is how hackathon projects end up claiming capabilities they do
not have.

---

## 1. Proof of concept (what is built)

Three layers, one model.

```
┌──────────────────────────────────────────────────────────────────────┐
│  apps/console/              React + Vite + TS + Tailwind + MapLibre   │
│  Dispatch · Compare · Corridor · Impact · Method · Pre-arrival        │
│  No routing arithmetic. Falls back to data/*.json when the API is down│
└───────────────────────────────┬──────────────────────────────────────┘
                                │ HTTP, JSON
┌───────────────────────────────▼──────────────────────────────────────┐
│  services/api/              FastAPI + SQLite                          │
│  transport and persistence only                                       │
│                                                                       │
│    /api/decide          /api/impact        /api/coverage              │
│    /api/incidents/…     /api/facilities    /api/sensitivity           │
│    PATCH /api/facilities/{id}/capability  ← capability is a parameter │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ imports
┌───────────────────────────────▼──────────────────────────────────────┐
│  packages/gh60_core/        THE MODEL — one implementation            │
│                                                                       │
│    capability_match · p_transfer · arrival_min                        │
│    expected_definitive_min · rank · baseline_choice · gh60_choice     │
│                                                                       │
│    pure functions, no framework, no I/O, 21 tests                     │
└───────────────────────────────▲──────────────────────────────────────┘
                                │ imports
                    tools/build_fixtures.py  →  data/*.json
                                                (API seed + offline fallback)
```

### The one architectural decision that matters

**The model exists once, in Python, and everything imports it.** The fixture builder
imports it. The API imports it. The frontend does not reimplement it — it calls the API.

Two implementations drift. When they drift, the numbers in the pitch deck stop matching
the numbers in the running system, and a judge who checks finds a contradiction. This
layout makes that failure impossible rather than merely unlikely.

It is also why `tools/build_fixtures.py` was refactored to import `gh60_core` partway
through the build, and why the regenerated figures were checked to be byte-identical
afterwards.

### Layer rules

| Layer | May import | May not |
|---|---|---|
| `packages/gh60_core` | stdlib only | frameworks, I/O, database, HTTP |
| `services/api/db.py` | `gh60_core`, sqlite3 | FastAPI types |
| `services/api/main.py` | `gh60_core`, `db` | arithmetic — it belongs in the core |
| `apps/console/src/api` | fetch, fixtures | routing logic |
| `apps/console/src/screens` | everything local | routing logic |

If you find yourself writing arithmetic in `main.py` or in a React component, it belongs
in `gh60_core` with a test.

### Why SQLite and not Postgres

The PoC is scored on being **reproducible from the repository**. SQLite means one
command, no Docker, no connection string, no service to start, and no new way for a
reviewer's machine to fail during marking. The database seeds itself on first boot from
the committed fixtures. Nothing in the schema is SQLite-specific enough to block a move
to Postgres in a pilot.

### Why there is a backend at all

A frontend with committed JSON would have been simpler. The backend earns its place for
three reasons:

1. **Decisions are computed live, not looked up.** Change a facility's capability and
   every recommendation on the corridor changes with it. A static build can only replay
   precomputed answers.
2. **`PATCH /api/facilities/{id}/capability`** turns "capability is a parameter, not a
   constant" from a claim into something a judge can test in ten seconds. Switching off
   the CT scanner at Nellimarla reroutes 9 incidents.
3. **The audit trail.** `capability_change` and `decision` record what the system
   believed when it made a recommendation, and who told it so. That is the first
   question asked after any adverse outcome, and a system that cannot answer it is not
   deployable in emergency care.

### Offline requirement

The demo must survive a dead network and a dead backend.

- IBM Plex self-hosted in `public/fonts/`. No CDN imports, no Google Fonts.
- If the API is unreachable, the console serves the committed `data/*.json` and shows
  one honest banner: `OFFLINE — SERVING COMMITTED FIXTURES`. Never a blank screen,
  never a pretence that the API is up.
- Map tiles: attempt the configured source, and on any failure render the corridor on a
  blank canvas with a faint graticule and the same GeoJSON layers.

Test it: build, serve `dist/`, stop the API, reload.

---

## 2. Pilot deployment (what it becomes)

This section is for the pitch and the feasibility question. **Do not build it.** It is
here so the PoC's shape does not paint the project into a corner — and it does not:
`gh60_core` moves behind a load balancer unchanged, and the capability register
replaces `db.py` without touching the model.

```
┌─────────────┐   crash call
│  108 caller │─────────────┐
└─────────────┘             ▼
                  ┌──────────────────────┐
                  │  108 DISPATCH CONSOLE│   existing system, unchanged
                  │  (GVK EMRI / state)  │
                  └───────┬──────────────┘
                          │  location, mechanism, visible signs
                          ▼
                  ┌──────────────────────┐
                  │   GH60 DECISION API  │   ← the only new component
                  │                      │
                  │   capability match   │
                  │   transfer cost      │
                  │   ranking            │
                  └───┬──────────┬───────┘
                      │          │
         ┌────────────▼──┐   ┌───▼──────────────┐
         │ CAPABILITY    │   │ TRAVEL TIME      │
         │ REGISTER      │   │ SERVICE          │
         │               │   │                  │
         │ HFR facility  │   │ OSM road graph   │
         │ IDs           │   │ + 108 GPS traces │
         │ PM-JAY        │   │ + time-of-day    │
         │ empanelment   │   │   and weather    │
         │ state dir.    │   │   multipliers    │
         │ + bed status  │   │                  │
         └───────────────┘   └──────────────────┘
                      │
                      ▼
         ┌───────────────────────────┐
         │ PRE-ARRIVAL NOTIFICATION  │──► receiving trauma bay display
         └───────────────────────────┘
```

### Why this is a realistic deployment path

**GH60 is a panel, not a system.** It does not replace the dispatch console, the
ambulance fleet management system, or any hospital information system. It answers one
question and hands the answer back. A state EMS operator adopts it by adding a pane to
a screen dispatchers already stare at.

**No vehicle hardware.** Nothing is fitted to an ambulance. No sensors, no crash
detection units, no roadside equipment. This is the single biggest reason it can be
piloted in months rather than years.

**The capability register already partly exists.** The MoRTH pilot scheme for cashless
treatment of road accident victims maintains an empanelled-hospital list keyed to
Health Facility Registry IDs, with Ayushman Bharat PM-JAY hospitals deemed empanelled.
GH60 reads that list rather than inventing one. Bed and duty-roster status is the part
that does not exist and has to be built — see `docs/LIMITS.md`, because it is the
hardest part of the whole proposal and should be presented as such.

**The incentives already point the right way.** Under the same scheme the state carries
the cost of treatment for up to seven days. Sending a patient to a facility that cannot
treat them means paying for a stabilisation admission *and* a definitive one. Routing
correctly is cheaper for the payer as well as better for the patient.

### What a pilot would cost

The software is not the expense. The capability survey is.

| Item | Rough cost |
|---|---|
| Decision service + dispatch console integration | Engineering time, no licence |
| Road graph | OpenStreetMap — free |
| Facility register | HFR / PM-JAY empanelment — already maintained |
| **Facility capability audit, one district** | **the real cost** — a physical survey of each facility's actual 24×7 capability |
| Bed and roster status feed | Per-facility integration, the long pole |

Quote the capability audit honestly as the dominant cost and the main risk. A judge who
has worked in health systems will respect that far more than a claim that it is free.

### Scaling

The routing engine is geography-agnostic. Adding a district means adding rows to the
facility table and extending the road graph. Nothing is tuned to NH-16. The thing that
does not scale automatically is capability data freshness — that scales with people,
not code, and the pitch should say so.
