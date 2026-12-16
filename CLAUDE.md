# GH60 — operating instructions for Claude Code

Read this file completely before writing any code.

---

## What this is

GH60 is a **destination decision layer for road crash victims**. It sits inside an
ambulance dispatch console and answers one question: *which hospital should this
ambulance drive to?*

Hackathon proof of concept for the Road Safety Innovation Challenge & Hackathon 2027
(IIT Madras). Submission closes **20 December 2026**. The PoC repository is worth 20%
of the marks and is scored on "works as claimed, tested in realistic conditions,
**reproducible from the repository**".

---

## What already exists — do not rewrite it

**The backend is built, working and tested. 47 backend tests pass, and 53 console tests.**

| Already done | Where |
|---|---|
| The routing model | `packages/gh60_core/` — 22 tests |
| FastAPI decision service | `services/api/` — 25 tests |
| SQLite schema + seed | `services/api/schema.sql`, `db.py` |
| Deterministic dataset | `data/*.json`, built by `tools/build_fixtures.py` |

Verify before you start:

```bash
python3 -m pytest packages/gh60_core/tests services/api/tests -q   # 47 passed
cd apps/console && npm test                                          # 53 passed
python3 -m uvicorn services.api.main:app --port 8000               # then /docs
```

If a test fails on arrival, stop and report it. Do not "fix" it by changing the
assertion — those tests pin down claims the pitch deck makes.

**Do not duplicate the model in TypeScript.** The whole reason the model is one Python
package is that two implementations drift, and when they drift the numbers in the deck
stop matching the running system. The frontend calls the API. It does no routing
arithmetic of its own.

---

## Your job: `apps/console/`

A React + Vite + TypeScript + Tailwind + MapLibre frontend, six screens, specified in
`apps/console/BUILD_SPEC.md`. Build in the order given there.

---

## The one rule that matters most

**Do not invent a number. Ever.**

Every figure on screen comes from an API response. If a figure you want is not in a
response, you have two options and only two:

1. Add it to the API — in `packages/gh60_core` if it is arithmetic, with a test.
2. Do not display it.

You may not type a plausible-looking number into JSX. You may not round a number up
because it reads better. You may not write "~40 minutes saved" when the API says 43.1.

During layout work, use the literal string `—` and a `TODO(data)` comment. A visibly
missing number is honest. A fabricated one is the fastest way to lose this competition.

The same applies to provenance. Facility capability values are **illustrative** and are
not verified against the Andhra Pradesh state health directory. Every facilities
response carries `provenance_warning`. **Render it, persistently, where a viewer can see
it.** Do not remove it because it spoils a screenshot.

---

## Stack

| Thing | Choice | Note |
|---|---|---|
| Build | Vite | `npm create vite@latest console -- --template react-ts` |
| Language | TypeScript | `strict: true`, no `any` in `src/lib/` |
| UI | React 18 | Function components and hooks only |
| Styling | Tailwind | Tokens in `tailwind.config.ts`, see `docs/DESIGN.md` |
| Map | MapLibre GL JS | `react-map-gl` wrapper is fine |
| Data | TanStack Query | Against the FastAPI service |
| Charts | **Hand-rolled SVG** | See below |
| Routing | React Router 6 | |
| Tests | Vitest + Testing Library | |

**No chart library.** Recharts, Chart.js and Nivo impose a visual language that fights
the design system, and their defaults are exactly the rounded, glowing, gradient-filled
look this project must avoid. Every chart here is a small amount of SVG. They are
simple, and `docs/DESIGN.md` specifies each one.

**Map tiles.** Use a muted basemap, labels only. We draw the corridor, facilities and
routes as GeoJSON on top. **Build the no-tiles fallback first, not last**: on any tile
failure, render the corridor on a blank canvas with a faint graticule and the same
layers. A demo video that dies because a tile server timed out is a lost submission.

**API base URL** comes from `VITE_API_BASE`, defaulting to `http://localhost:8000`.
Never hardcode it in a component.

---

## Offline and resilience

The demo must survive a dead network and a dead backend.

1. Self-host IBM Plex in `public/fonts/`. No Google Fonts, no CDN imports.
2. If the API is unreachable, fall back to the committed fixtures in `data/` and show a
   single honest banner: `OFFLINE — SERVING COMMITTED FIXTURES`. Do not fail to a blank
   screen, and do not pretend the API is up.
3. No loading spinners for fixture-backed fallbacks. Nothing loads.

Test it: build, serve `dist/`, stop the API, reload. Everything must still render.

---

## Repository layout

```
gh60/
  CLAUDE.md                  this file
  README.md                  submission deliverable — 8 required sections, do not restructure
  data/                      generated fixtures: API seed + frontend offline fallback
  packages/gh60_core/        THE MODEL — one implementation, imported everywhere
  services/api/              FastAPI + SQLite decision service
  tools/build_fixtures.py    regenerates data/ deterministically
  apps/console/              ← YOU BUILD THIS
  docs/
    ARCHITECTURE.md          how the pieces fit, and the pilot deployment path
    API_CONTRACT.md          every endpoint and response shape
    DESIGN.md                the design system — read before any styling
    METHOD.md                the model, every constant, why
    LIMITS.md                where this fails — build it as a screen
    RUNBOOK.md               how to run it, and how not to break the demo
```

---

## Build order

Full detail in `apps/console/BUILD_SPEC.md`.

1. Scaffold, design tokens, self-hosted fonts, typed API client, offline fallback
2. **Screen 1 — Dispatch.** The demo video opens here. Get it right.
3. **Screen 2 — Compare.** The two timelines. This is the screen that makes the point.
4. Screen 3 — Corridor coverage
5. Screen 4 — Impact
6. Screen 5 — Method and limits
7. Screen 6 — Pre-arrival notification
8. Offline check, keyboard navigation, print stylesheet

**Screens 1 and 2 carry the submission.** If time runs short, ship those two finished
rather than six unfinished.

---

## Things that will lose marks — do not do them

- Gradients. Anywhere. Background, button, chart fill, map overlay.
- Neon, radium, electric or high-saturation accent colours.
- Glassmorphism, frosted panels, backdrop blur, glow, drop shadows.
- Border radius above 2px.
- Emoji, anywhere.
- Colour as decoration. Colour encodes golden-hour outcome or capability presence. Nothing else.
- Fake live data. No `setInterval` ticking a counter. No simulated incoming call.
- Claiming the capability data is verified. It is illustrative.
- Reimplementing routing arithmetic in TypeScript.

## Things that will win marks — do them

- **The limits screen.** The brief explicitly rewards stating where a solution fails,
  including at night, in rain and on rural roads. `docs/LIMITS.md` is the content.
  Link it in the main navigation. It is a differentiator, not a disclaimer.
- **The capability patch control.** `PATCH /api/facilities/{id}/capability` lets a
  viewer switch off the CT scanner at Nellimarla and watch the corridor re-decide. This
  turns "capability is a parameter, not a constant" from a claim into something a judge
  can test with their own hands. Put it in the UI.
- **The rain gap.** In rain 33 km between km 34 and km 85, in two stretches (km 34–54
  and km 74–85), have no capability-complete facility reachable inside 60 minutes under
  *any* routing. Show it. It says routing is not a substitute for a trauma centre and
  points at exactly where one belongs.
- **The single point of failure.** The two stretches are separate only because MIMS
  Nellimarla covers km 55–73. With its CT out of service they merge into one 52 km gap
  (km 34–85), and clear weather opens a 40 km gap. The Corridor screen's what-if shows
  it, from `GET /api/coverage?disable=mims-nlm:ct`. `docs/LIMITS.md` §3.
- **Showing when GH60 agrees with current practice** — 20% of severe cases. A system
  that overrode every decision would be suspect.
- **Staleness.** Each facility carries `verified_days_ago` and a `freshness` band. A
  claim last checked 203 days ago must *look* less trustworthy than one checked 19 days
  ago.

---

## Vocabulary — use these words exactly

| Term | Means |
|---|---|
| **Definitive care** | A facility that can complete treatment without onward transfer |
| **Golden Hour Compliance Rate (GHCR)** | Share of severe cases reaching definitive care within 60 min of the call |
| **Capability match** | Weighted fraction of the required capability set a facility covers, 0–1 |
| **Secondary transfer** | Moving a patient from the first hospital to one that can actually treat them |
| **Required capability set** | What this injury needs — CT, neurosurgery, blood bank, ventilated ICU |
| **Baseline / current practice** | Nearest facility that will admit, excluding PHCs |

Never write "triage score", "severity score" or "AI prediction". **GH60 does not
diagnose.** It derives a capability requirement with a confidence and ranks destinations
against it. That distinction is the clinical and legal safety argument for the entire
system. Keep it clean in every label, tooltip and heading.

---

## Headline numbers

Read them from `GET /api/impact`, `/api/coverage` and `/api/sensitivity`. Reproduced
here so you can sanity-check your screens, **not so you can hardcode them**.

| Figure | Value |
|---|---|
| Incidents modelled | 60 (50 severe, 10 stable) |
| GHCR, current practice | 26.0% |
| GHCR, GH60 | 84.0% |
| GHCR, GH60 with 30% stale capability data | 52.0% |
| Mean time to definitive care | 91.9 min → 48.8 min |
| Mean P(secondary transfer) | 0.68 → 0.05 |
| GH60 agrees with current practice | 10 of 50 severe (20%) |
| Severe cases landing at a CHC under current practice | 33 of 50 |
| Severe cases sent to KGH (91% occupancy) under GH60 | 1 of 50 |
| Corridor km with no definitive care inside 60 min, rain | 33 km, two stretches (km 34–54, km 74–85) |
| Same, with the CT at MIMS Nellimarla out of service | 52 km, one stretch (km 34–85); 40 km in clear |

**26% → 84%, falling to 52% when capability data is 30% stale.** Those three figures
travel together. Never show 84% without 52% anywhere in the interface.

### The demo case

`POST /api/decide {"corridor_km": 48, "hour": 2, "profile": "head_injury_altered_consciousness"}`

- Current practice: CHC Cheepurupalli, arrives **41.0 min** — capability match **0.0**,
  missing CT, neurosurgery, ventilated ICU, blood bank — definitive care at **114.5 min**
- GH60: MIMS Nellimarla, arrives **58.1 min** — capability match **1.0** — definitive
  care at **58.1 min**

The ambulance that looks 17 minutes slower gets the patient treated 56 minutes sooner.
Screens 1 and 2 exist to make that legible in about four seconds.

---

## When you are unsure

Stop and say so in your report rather than guessing.

- A figure a screen needs is not in any API response → report it; do not hand-edit
  `data/`, which is generated output.
- `docs/DESIGN.md` disagrees with your instinct → follow `docs/DESIGN.md`.
- A backend test fails → report it; do not weaken the assertion.

Report at the end: what you built, what you did not build, every placeholder you used,
and every assumption you made. An honest gap list is worth more than a claim of
completeness.
