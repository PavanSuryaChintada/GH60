# GH60 — runbook

How to run it, how to check it, and how not to break it during the demo.

---

## Prerequisites

- Python 3.10+
- Node 18+

No Docker required. No Postgres. No API keys. No network at run time.

---

## Full start, from a clean clone

```bash
# 1. backend
pip install -r services/api/requirements.txt
python3 -m pytest packages/gh60_core/tests services/api/tests -q    # expect 47 passed
python3 -m uvicorn services.api.main:app --port 8000

# 2. frontend, in a second terminal
cd apps/console
npm install
npm run dev                                                          # http://localhost:5173
npm test                                                             # expect 53 passed
```

To check the offline fallback, serve the production build (`npm run build && npm run
preview`, port 4173), stop the API and reload. Every screen must still render, under the
`OFFLINE — SERVING COMMITTED FIXTURES` banner.

The database creates and seeds itself on first boot at `services/api/gh60.db` from
`data/*.json`. There is no migration step.

Interactive API docs: <http://localhost:8000/docs>

---

## Verify it works

```bash
curl -s localhost:8000/health
curl -s localhost:8000/api/impact | python3 -m json.tool | head -20
```

`GET /api/impact` must report `ghcr_baseline_pct 26.0` and `ghcr_gh60_pct 84.0`. If it
does not, the fixtures and the model have diverged — regenerate with
`python3 tools/build_fixtures.py` and re-run the tests before going further.

The demo case:

```bash
curl -s -X POST localhost:8000/api/decide \
  -H 'content-type: application/json' \
  -d '{"corridor_km":48,"hour":2,"profile":"head_injury_altered_consciousness"}'
```

Expect: baseline CHC Cheepurupalli, arrives 41.0 min, capability match 0.0, definitive
care 114.5 min. Recommendation MIMS Nellimarla, arrives 58.1 min, match 1.0, definitive
care 58.1 min.

---

## Regenerating the dataset

```bash
python3 tools/build_fixtures.py
python3 tools/build_console_snapshot.py   # the console's offline copy; `make fixtures` runs both
```

Deterministic, `SEED = 20261215`, no third-party packages. Re-running reproduces the
identical dataset and the identical headline figures. The decision logic is imported
from `packages/gh60_core` — the same module the API uses — so the fixtures, the tests
and the running system cannot disagree.

After regenerating, delete `services/api/gh60.db` so it reseeds, or call
`POST /api/reset`.

---

## Demo script — two minutes

The video is 2 minutes maximum. This is the running order.

`/` is the public page; *Open portal* goes to the sign-in page at `/console/login`. Click a demo account (the usernames and passwords are on the page): *108 dispatcher* opens on Dispatch with the km 48 call already decided. To show the flow, sign in as the dispatcher in one tab and the hospital (MIMS Nellimarla) in another: send, then *We are ready*, then the *Ambulance crew* hands over; done steps turn green in every portal and in the Log. Six clicks carry the demo: *Why?*, Compare, Corridor, the CT switch, Impact. The *Tour* button in the header walks every screen.

**0:00–0:30 — the problem, on a real road.**
Corridor screen, rain condition on. Point at the two red stretches inside the km 34–85
bracket. One sentence: on these 33 km of NH-16, in rain, no hospital that can treat a
head injury is reachable inside the golden hour. Then flip the CT switch at
Maharajah's Institute (MIMS Nellimarla): the two stretches merge into one 52 km gap. One
sentence: one scanner holds the middle of this road. Flip it back.

**0:30–1:30 — the solution working.**
Dispatch screen, incident at km 48, 02:00, head injury.

- The answer: MIMS Nellimarla, treated at 58 min, in time, every capability chip ticked
- The line under it: the nearest hospital, CHC Cheepurupalli, is 17 min closer, but
  treatment starts 56 min later; *Why this hospital?* shows it has none of what this injury needs
- Compare screen: the two timelines, the 60-minute rule, the stabilise-and-transfer
  block that eats the hour

Then the capability control: switch off the CT scanner at Nellimarla. **9 incidents
reroute.** Capability is a parameter, not a constant. Restore it.

**1:30–2:00 — impact and what happens next.**
Impact screen: 26% → 84%, and immediately 52% at 30% stale data. Say both numbers out
loud. Then the limits screen for three seconds: this is what we do not know.

Do not narrate the architecture. Do not show code. Show the product working.

---

## Not breaking the demo

- **Run `POST /api/reset` before recording.** Any capability change left over from
  rehearsal will silently alter every figure on screen.
- **Record with the network off** if you can. It proves the offline fallback and removes
  the one thing that can hang mid-take: map tiles.
- **Check the provenance banner is visible** in the frame you screenshot for the deck.
  Cropping it out and then being asked "is this real hospital data?" is the worst
  possible moment to explain.
- **Do not resize the window mid-recording.** The layout is responsive but reflow looks
  like a glitch on video.
- **Say 52% every time you say 84%.** In the video, in the pitch, in answers. If a judge
  hears 84% alone and later finds the sensitivity table, the honesty advantage inverts
  into a credibility problem.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `503 run tools/build_fixtures.py first` | `data/summary.json` missing | `python3 tools/build_fixtures.py` |
| Impact numbers are not 26/84 | leftover capability patches | `POST /api/reset` |
| Frontend shows `OFFLINE` banner | API not running or wrong port | start uvicorn on 8000, or set `VITE_API_BASE` |
| Map is blank but layers render | tile source unreachable | expected — the no-tiles fallback is working |
| CORS error in console | console served from a host other than localhost or 127.0.0.1 | add the origin in `services/api/main.py` |
| Tests fail on a fresh clone | fixtures and model diverged | regenerate fixtures, then re-run tests |

---

## Submission checklist

From the organisers' guidelines:

- [ ] Idea submission (**required**) — PDF, covers all eight Card 01 points
- [ ] PoC ZIP — this repository, with `README.md` covering all eight Card 02 sections
- [ ] Demo video — 2 minutes maximum, shows the product working, not slides
- [ ] Pitch deck — PDF or PPT, ≤50 MB, ≤10 slides, **opens with novelty**
- [ ] `README.md` links to the demo video and the pitch deck
- [ ] Everything on Google Drive with view and download access for evaluators
- [ ] **Every link opened in an incognito window to confirm it works without signing in**

Before zipping:

```bash
rm -f services/api/gh60.db          # seeds itself; do not ship a mutated database
rm -rf apps/console/node_modules apps/console/dist
python3 -m pytest packages/gh60_core/tests services/api/tests -q
```
