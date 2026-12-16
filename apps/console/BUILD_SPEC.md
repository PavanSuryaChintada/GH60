# GH60 console — build specification

Six screens. Build in this order. Screens 1 and 2 carry the submission.

Read `docs/DESIGN.md` before writing any styling and `docs/API_CONTRACT.md` before
writing the client. Do no routing arithmetic here — the API does it.

---

## 0. Scaffold

```bash
npm create vite@latest console -- --template react-ts
cd console && npm i react-router-dom @tanstack/react-query maplibre-gl react-map-gl
npm i -D tailwindcss postcss autoprefixer vitest @testing-library/react jsdom
```

Before any screen:

- Design tokens from `docs/DESIGN.md` into `tailwind.config.ts` as named colours
  (`paper`, `surface`, `rule`, `ink`, `outside`, `marginal`, `within`, `chosen`,
  `baseline`). **Do not use Tailwind's default palette** — no `blue-500`, no
  `red-400`. If a colour is not in the token list it does not go on screen.
- IBM Plex Sans, Sans Condensed and Mono self-hosted as woff2 in `public/fonts/`,
  declared with `@font-face`. No Google Fonts.
- A base layer setting `font-variant-numeric: tabular-nums` on a `.num` class, applied
  to every numeral in the app.
- `src/api/client.ts` — typed fetch against `VITE_API_BASE` (default
  `http://localhost:8000`), with the offline fallback below.
- `src/lib/format.ts` — `minutes()`, `percent()`, `probability()`. Every number on
  screen goes through one of these. One decimal place for minutes and percentages,
  two for probabilities. Never round for aesthetics.

### Offline fallback

Wrap the client: on network failure, serve the committed JSON from `data/` (import it
at build time) and set a global `offline` flag. Render one banner —
`OFFLINE — SERVING COMMITTED FIXTURES` — in the header. Never fail to a blank screen,
never pretend the API is up. Build this now, not later.

### Shell

Top bar, 48px: `GH60` wordmark, corridor name from `GET /api/corridor`, then the
persistent provenance banner from `provenance_warning`, and a `Tour` button; a `← GH60` link before the wordmark returns to the public page. Left nav
rail, 180px, seven links, Home first. Nothing else chrome-like.

---

## Public page, home, help and tour

- **Public page — `/`.** Outside the console. Sticky 64px header (wordmark, Problem · How it works · Results · Limits, *Open portal*), hero, the four-figure results strip (26.0 / 84.0 / 52.0 / mean time saved, all from `/api/impact` and `/api/sensitivity`), the problem beside the km 48 timeline, how it works, what is different, where it fails, a short architecture summary, deployment, and a footer with the provenance banner.
- **Architecture page — `/architecture`.** Every layer with its parts, the tech stack with declared versions, the request flow, all API routes, the tables, resilience and tests, and the pilot path. Static prose, no figures. *Open portal* goes to `/console`; *Take the tour* to `/console?tour=1`, which starts the tour. Old console paths (`/call`, `/corridor`, ...) redirect under `/console`.
- **Home — `/console`.** The console's start-here page, no cards. Hero: the question, one plain line on what GH60 does, *Open the dispatch console* and *Take the tour*, and beside it the demo call as two bars against the golden hour (every figure from the API). Then the results strip (GHCR with its stale-data figure, mean minutes saved), a *Try your own call* form that opens Dispatch, and the six screens as a numbered list in tour order. The about text lives on the public page at `/`.
- **Help.** A `?` beside each panel heading opens a plain-language popover (texts in `src/lib/help.ts`, no figures); Escape, an outside click or a second click closes it.
- **Tour.** The header `Tour` button walks every screen step by step with Back, Next and Close; it starts by itself only from the public page's tour link, and Escape returns focus to the button.

---

## 1. Dispatch — `/call` and `/incident/:id`

The console opens on Home (`/console`); its primary button opens this screen on the demo call.

```
┌──────────────────────────────────────────────────────────────────────┐
│ header 48px                                                          │
├────────────┬─────────────────────────────────────────────────────────┤
│ INTAKE     │ ANSWER — send the ambulance to · definitive care ·      │
│ 320px      │ verdict                                                 │
│            ├────────────────────────────────────┬────────────────────┤
│            │ MAP                                │ DECISION           │
│            │ flex                               │ 380px              │
├────────────┴────────────────────────────────────┴────────────────────┤
│ TIMELINE STRIP 104px                                                 │
└──────────────────────────────────────────────────────────────────────┘
```

**Intake (left).** Incident list from `GET /api/incidents` as a keyboard-navigable
listbox: ID, km marker, hour, a rain mark, severity. Selecting one loads
`GET /api/incidents/{id}/decision`. Below the list, the selected incident's detail:
vehicle, entrapment, conditions, and the caller's described injury
(`profile_label`).

Then the derived block, which must be labelled carefully:

> `REQUIRED CAPABILITY` — the chips from `required_capability`, each with its weight
> `CONFIDENCE 0.82` — and the words *derived from the call, not a diagnosis*

**Map (centre).** Corridor polyline from `GET /api/corridor` anchors. Crash point as a
10px `--outside` square. Facilities as 8px squares, filled by capability match for
*this* injury: `--within` complete, `--marginal` partial, hollow if none. Two routes:
GH60 solid `--chosen`, current practice dashed `--baseline`, and the onward transfer
leg dashed `--outside` when `baseline.p_transfer > 0.5`. No animation.

**Decision (right).** The candidate table, `docs/DESIGN.md` §Candidate table. Columns
`FACILITY · ARRIVE · MATCH · P(XFER) · DEFINITIVE`, sorted by `expected_definitive_min`.
Top row is the recommendation. Mark the current-practice row with a `--baseline` left
border.

`MATCH` renders as a segment bar — one segment per capability in the required set,
filled or hollow — **not a percentage**. A dispatcher needs to see *which* capability is
missing. Use the `missing` array for the hollow ones and as the tooltip.

In the answer panel above the map, the verdict line, which is the whole argument in one sentence:

> `CHC Cheepurupalli is 17.1 min closer and 56.4 min slower to definitive care.`

Compute the two deltas from the response. If `agrees_with_current_practice` is true,
say so plainly instead: `GH60 agrees with current practice for this case.`

**Timeline strip (bottom).** Both policies on a shared minute scale, per
`docs/DESIGN.md` §Timeline strip, driven by the `timeline` arrays. The 60-minute rule
runs through both bars.

---

## 2. Compare — `/compare/:id`

The same two timelines, full width, large, with every segment labelled and the minute
figures called out. This is the screen that makes the point; it exists so a judge
pausing the video understands it without narration.

Add, beneath:

- A short derivation of each side's total, segment by segment, as a table
- The capability gap: what the current-practice facility was missing
- `P(secondary transfer)` for both, as a probability not a percentage

Nothing else. No commentary, no "insights" panel.

---

## 3. Corridor — `/corridor`

`GET /api/coverage?condition=clear` and `?condition=rain`.

- The 110 km as a horizontal band with facilities plotted at `corridor_km`, each with a
  capability chip row and a staleness bar (`freshness` from `GET /api/facilities`)
- The coverage profile chart, `docs/DESIGN.md` §Charts: two step lines, clear and rain,
  with the 60-minute rule
- The rain gap bracketed below the axis: `NO DEFINITIVE CARE WITHIN 60 MIN — KM 34–85,
  33 KM`, then the stretches it is made of (`uncovered_runs`: km 34–54 and km 74–85),
  with one line of plain text: *routing cannot close this gap; a facility can*
- A what-if control, CT out of service at none, MIMS Nellimarla or RIMS Srikakulam, one
  at a time (`GET /api/coverage?disable=mims-nlm:ct`, nothing stored): at MIMS the two
  stretches merge into one 52 km gap, at RIMS the north end opens; stated against the
  seeded figures

A condition toggle switches the map and the band between clear and rain.

---

## 4. Impact — `/impact`

`GET /api/impact` and `GET /api/sensitivity`.

- Two big figures: GHCR current practice and GHCR GH60. Mono, 34px. **Directly beneath
  them, not in a footnote, the third figure: 52.0% at 30% stale capability data.**
  The component must make it impossible to screenshot 84% without 52%.
- Mean time to definitive care, both policies
- Agreement: `GH60 agrees with current practice in 10 of 50 severe cases`
- Outcome distribution histogram, both policies, 10-minute bins
- Load distribution bars — where the 50 severe cases land under each policy. Label the
  finding: 33 of 50 go to a CHC under current practice; 1 of 50 goes to KGH under GH60
- Sensitivity line chart, y axis from 0, the 30% point annotated

Every chart carries `n = …`.

---

## 5. Method and limits — `/method`

Two sections on one screen. Content is `docs/METHOD.md` and `docs/LIMITS.md` — do not
paraphrase them into something softer.

- Every constant from `GET /api/constants` in a table, with its justification
- The capability-match and transfer-probability formulas
- **The limits list in full**, including: stale capability data is the binding
  constraint; `T_STABILISE` is the most consequential constant and is not measured;
  ambulance availability is not modelled; GHCR is a proxy for survival, not a measure
  of it

Give this screen the same visual weight as the others. It is a differentiator.

---

## 6. Pre-arrival — `/prearrival/:id`

`GET /api/prearrival/{id}`. Styled as a receiving-end display, not a dispatcher screen:
larger type, fewer elements, readable across a resuscitation bay.

Patient profile, ETA, required capability, what to have ready. Carry the `caveat`
verbatim: *required capability is derived from a phone description. It is a prediction,
not a diagnosis.*

---

## 7. The capability control

Put this on the corridor screen or in a facility drawer. It is the reason the backend
exists.

A facility detail panel with its capability vector as toggles and a bed-count field,
posting `PATCH /api/facilities/{id}/capability` with a `reason`. On success show
`incidents_rerouted` and the `moved` list, and refetch every open query.

> Switch off the CT scanner at Nellimarla → **9 incidents rerouted**

Include a `POST /api/reset` button labelled `RESTORE SEEDED VALUES`.

This turns "capability is a parameter, not a constant" from a claim into something a
judge can test with their own hands in ten seconds.

---

## 8. Finishing

- **Offline check.** Build, serve `dist/`, stop the API, reload. Everything renders from
  fixtures with the offline banner.
- **Keyboard.** Every screen reachable and operable without a mouse. Incidents are a
  listbox, candidates a table with roving focus. Focus ring never removed.
- **Print stylesheet.** Per `docs/DESIGN.md` §Print. Judges print things.
- **Greyscale check.** Print one page in greyscale. Every verdict must still be
  readable, because colour is never the only channel.
- **Responsive.** Down to 900px everything stacks, map fixed at 320px, nothing breaks.

---

## Tests

Vitest, in `src/lib/` and for the three components that carry meaning:

- `format.ts` — rounding never flatters; 43.1 never renders as "about 40"
- Candidate table — sorted by definitive time, recommendation first, missing
  capabilities rendered as hollow segments
- Timeline — segment widths proportional to minutes; the 60-minute rule at the right
  offset
- Impact — **a test asserting 84% cannot render without 52% in the same component.**
  This one matters: it is the honesty guarantee, enforced in code.
- Offline fallback — with `fetch` stubbed to reject, screens render from fixtures and
  the banner appears
