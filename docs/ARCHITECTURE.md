# GH60 — architecture

Two architectures are described here. The first is the working proof of concept. The
second is what it becomes in a pilot deployment. They are separated deliberately,
because conflating them is how hackathon projects end up claiming capabilities they do
not have.

---

## 1. Proof of concept (what is built)

Three layers, one model, and two pages in front of them: the public page at `/` and the
console at `/console`.

```mermaid
flowchart TB
  subgraph browser["Browser"]
    direction TB
    landing["Public page /<br/>Landing.tsx: hero, results strip, problem, how it works,<br/>where it fails, deployment, team, provenance banner"]
    subgraph consoleApp["Console /console, React Router basename"]
      direction TB
      shell["Shell.tsx<br/>nav, provenance banner, Tour, back link to /"]
      screens["Screens<br/>Home · Dispatch · Compare · Corridor<br/>Impact · Method and limits · Pre-arrival"]
      map["MapView.tsx, MapLibre<br/>on tile or WebGL failure:<br/>CorridorDiagram.tsx on a graticule"]
      shell --> screens --> map
    end
    hooks["api/hooks.ts, TanStack Query"]
    client["api/client.ts<br/>fetch VITE_API_BASE + path"]
    snapshot[("data/console_snapshot.json<br/>bundled, read only when the API is unreachable")]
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
    vit["vitest: 32 console<br/>offline mode, 84% never without 52%, tour, public page"]
  end
  pyt -.-> core
  pyt -.-> api
  vit -.-> browser
```

### The path of one call

The demo call from Dispatch, and what happens when the API is not there.

```mermaid
sequenceDiagram
  actor D as Dispatcher
  participant UI as Console, Dispatch screen
  participant CL as api/client.ts
  participant API as FastAPI
  participant DB as SQLite
  participant M as gh60_core

  D->>UI: corridor km, hour, injury profile, rain, entrapment
  UI->>CL: useDecision(call)
  CL->>API: POST /api/decide
  API->>DB: facilities with their current capability
  API->>M: decide(incident, facilities)
  M-->>API: current practice choice, GH60 choice, ranked candidates, timelines
  API-->>CL: JSON with provenance_warning
  CL-->>UI: answer, timeline, verdict
  alt API unreachable
    CL->>CL: look up the same call in console_snapshot.json
    CL-->>UI: the captured response and the OFFLINE banner
  end
```

### Capability is a parameter

The Corridor screen's switch, end to end. The what-if (`?disable=`) computes without
writing; the switch writes and leaves an audit row.

```mermaid
sequenceDiagram
  actor J as Judge
  participant UI as Console, Corridor screen
  participant API as FastAPI
  participant DB as SQLite
  participant M as gh60_core

  J->>UI: switch off the CT at MIMS Nellimarla
  UI->>API: PATCH /api/facilities/mims-nlm/capability
  API->>DB: update facility, append capability_change
  UI->>API: GET /api/coverage, /api/impact, decisions
  API->>DB: read the changed facility
  API->>M: rank every incident and every kilometre again
  M-->>UI: the corridor re-decides
  J->>UI: Reset
  UI->>API: POST /api/reset
  API->>DB: seeded capability restored, demo writes cleared
```

### Where it runs

The same repository, two services on one origin. Locally it is Vite on `:5173` and
uvicorn on `:8000`.

```mermaid
flowchart LR
  browser["Browser"] --> routing{{"Vercel routing, vercel.json rewrites"}}
  routing -->|"/api/*, /docs, /openapi.json"| apisvc["api service<br/>root: repository, framework: fastapi<br/>entrypoint services.api.main:app<br/>requirements.txt includes services/api/requirements.txt"]
  routing -->|"everything else"| consvc["console service<br/>root: apps/console, vite build<br/>VITE_API_BASE empty, so same origin<br/>every path rewrites to index.html"]
  apisvc --> tmp[("/tmp/gh60.db<br/>per instance, reseeds on a cold start")]
  consvc --> paths["/ public page<br/>/console the console"]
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
- If the API is unreachable, the console serves the committed `data/console_snapshot.json` and shows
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
