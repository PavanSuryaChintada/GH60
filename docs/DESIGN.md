# GH60 — design system

Read this before writing any styling. Where this document and your instinct disagree,
follow this document.

The target is a **clinical instrument**, not a product landing page. The reference
points are an ECG printout, a flight strip, a lab report: dense, quiet, legible at a
glance, entirely free of decoration. Someone is going to look at this screen while a
patient is bleeding. It should look like it knows that.

---

## Prohibited

These are not stylistic preferences. Any of them appearing in the build is a defect.

- Gradients of any kind, including subtle ones, including on charts and map overlays
- Neon, radium, electric or high-saturation accent colours
- Glassmorphism, frosted glass, backdrop blur, translucent panels
- Glow, drop shadows, elevation shadows, coloured shadows
- Border radius above 2px
- Emoji, anywhere
- Rounded cartoon icon sets
- Animated counters, fake live tickers, simulated incoming calls
- Loading spinners (nothing loads — the data is a local import)
- Colour used as decoration rather than as meaning
- Centred body text, letter-spaced headings, all-caps paragraphs
- Dark mode. One theme, light, built properly.

---

## Colour

The entire palette. Do not add to it.

```css
:root {
  /* surfaces */
  --paper:        #FFFFFF;   /* page */
  --surface:      #FAFAF9;   /* panels */
  --surface-2:    #F5F5F4;   /* table header, inset */
  --rule:         #E7E5E4;   /* hairlines */
  --rule-strong:  #D6D3D1;   /* section dividers */

  /* ink */
  --ink:          #1C1917;   /* primary text, numerals */
  --ink-2:        #57534E;   /* secondary text */
  --ink-3:        #A8A29E;   /* graphics and disabled only: 2.5:1 on white, too light for text */

  /* meaning — these four, and only for the meanings given */
  --outside:      #B42318;   /* outside the golden hour; capability absent */
  --marginal:     #B54708;   /* 50–60 min; partial capability; stale record */
  --within:       #15803D;   /* within the golden hour; capability complete */
  --chosen:       #1E40AF;   /* the GH60 route and recommendation */

  --baseline:     #78716C;   /* current-practice route — deliberately grey */
}
```

**Colour encodes exactly one thing: outcome against the golden hour, or presence of a
capability.** A heading is never coloured. A button is never coloured to draw the eye.
A chart series is never coloured for variety.

**`--chosen` also marks GH60 itself:** its wordmark, its buttons (Open portal, Find hospital), its
numbered steps, and the answer panel, which is GH60's recommendation (4px left edge, 5% tint). Every
other colour keeps the meaning above.

**Chips** say a status in words: solid where a thing is there, outlined where it is not (see
Components, Chips). Never colour without the words.

**Console shell.** Header and screen navigation sit on `--ink`, text in `--rule-strong`, the current
screen in `--paper` with a 3px bar. In print the header falls back to ink on paper. Panels are
separated by 1px `--rule-strong`.

**The colour key.** Every page carries the same five meanings, in words, beside the colour:
the public page under the hero, the console at the foot of the screen menu, and Jury questions
above the list (`components/ColourKey.tsx`, classes in `lib/colors.ts` `MEANING`).

| Colour | Means |
|---|---|
| Blue `--chosen` | GH60: its answer and its actions |
| Grey `--baseline` | Today: the nearest hospital, current practice |
| Green `--within` | In time, available, done (a sent call's finished steps) |
| Red `--outside` | Too late, missing, the problem |
| Amber `--marginal` | Careful: out-of-date data, demo only |

Public-page sections and jury answers take the colour of what they are about, on a 4px edge and
the small label, never the heading: the problem red, GH60's method and architecture blue, where it
fails amber, today's 108 process grey (its last step, the wrong hospital, red), what is real green,
what is demo amber. Each jury answer also says its tag in words.

The baseline route is grey on purpose. It is not the villain and should not be painted
red; it is what competent crews do today with the information they have.

### Fills

Where a chart needs a fill, use the meaning colour at 12% opacity over `--paper`, flat.
Never a gradient, never a pattern.

---

## Type

IBM Plex. Self-host the woff2 files in `public/fonts/` — **do not load from Google
Fonts.** The demo must render identically with no network.

| Role | Family | Size / weight | Notes |
|---|---|---|---|
| Screen title | Plex Sans Condensed | 24px / 600 | Sentence case |
| Section label | Plex Sans Condensed | 11px / 600 | Uppercase, `letter-spacing: 0.06em`, `--ink` |
| Body | Plex Sans | 14px / 400 | `line-height: 1.5` |
| Secondary | Plex Sans | 13px / 400 | `--ink-2` |
| Table header | Plex Sans Condensed | 11px / 600 | Uppercase, `--ink` |
| **All numerals** | **Plex Mono** | 13px / 400–500 | `font-variant-numeric: tabular-nums` |
| Big figure | Plex Mono | 34px / 500 | `--ink`, never coloured unless it is a verdict |
| Unit suffix | Plex Sans | 11px / 400 | `--ink-2`, e.g. the `min` after `48.8` |

Text is never `--ink-3`: every piece of text meets 4.5:1 contrast. `--ink-3` is for graphics
(timeline segments, the corridor line) and disabled controls.

**Every number on screen is Plex Mono with tabular numerals.** Minutes, percentages,
probabilities, km markers, bed counts, incident IDs. This is the single most important
typographic rule here: columns of figures must align on the decimal, and a figure that
changes must not reflow the row.

Units are set separately from the figure, smaller and in `--ink-2`:
`48.8` in mono at 34px, then `min` in sans at 11px.

---

## Layout

8px base grid. Every margin, padding and gap is a multiple of 8, with 4px permitted
inside dense table cells.

- Page gutter: 24px
- Panel padding: 16px
- Gap between panels: 1px, filled with `--rule` — panels share hairlines rather than
  floating apart. This is what makes it read as an instrument rather than a dashboard.
- **No cards.** A group is a section label (Plex Sans Condensed, 11px, uppercase,
  `--ink`), a 1px `--rule` line under it, and the content directly on `--paper`. No
  border around the group, no nesting. `--surface` / `--surface-2` fill only a table
  header or an inset. `border-radius: 2px`, and only where a border genuinely exists
  (inputs, buttons).
- No grid that places short text and stretches the cells. Set it in a single measured
  column or a real table.
- Maximum content width: none. This fills the viewport. It is a console.

### Dispatch screen grid

```
┌──────────────────────────────────────────────────────────────────────┐
│ header 48px — GH60 · corridor · provenance banner                    │
├────────────┬─────────────────────────────────────────────────────────┤
│ intake     │ SEND TO · the facility, 44px · Treated at · chips        │
│ 320px      │ Nearest hospital would be …            [ Why? ]          │
│            ├────────────────────────────────────┬────────────────────┤
│            │ map                                │ best destinations  │
│            │ flex, at least 360px               │ 420px, top three   │
└────────────┴────────────────────────────────────┴────────────────────┘
```

The console opens here, on the demo call. Why? opens the capability comparison and the
timeline strip inside the answer, and the page grows rather than squeezing the map.
Below 1280px the destinations sit under the answer and the map under them. Below 900px
everything stacks: answer, destinations, map (320px), intake. It
must not break — judges may open this on a laptop at an odd resolution.

---

## Components

### Provenance banner

Persistent, in the header, never dismissible:

> `CAPABILITY VALUES ARE ILLUSTRATIVE — NOT VERIFIED AGAINST THE STATE DIRECTORY`

11px Plex Sans Condensed, uppercase, `--marginal` text on `--surface-2`, 1px
`--rule-strong` bottom border. It is not a toast and it does not fade.

### Staleness indicator

Every facility shows `verified_days_ago` as a small mono figure with a 3-segment bar:

| Days | Bar | Colour |
|---|---|---|
| ≤ 30 | 3 filled | `--within` |
| 31–120 | 2 filled | `--marginal` |
| > 120 | 1 filled | `--outside` |

A capability claim that has not been checked in 203 days must *look* less trustworthy
than one checked 19 days ago.

### Operator language (Dispatch, Compare, Pre-arrival)

A dispatcher is not reading; they want one answer. These screens speak plainly and keep
the model's figure one hover away (a `title`) and in the Why? panel:

| Model | On screen |
|---|---|
| `p_transfer` 0.95 | 95% chance this patient gets moved again |
| `capability_match` 0.00 | Has none of what this injury needs |
| `expected_definitive_min` 114.5 | Treated at 1h 54m |
| `arrival_min` 41.0 | Arrives 41 min |
| `within_60` false | Too late / misses the golden hour |
| GHCR | Reached care in time (GHCR beneath) |

Minutes are **floored, never rounded up**: 114.5 is `1h 54m`, 58.1 is `58 min`. The
comparison line uses the differences of the floored figures, so it always matches them:
*Nearest hospital: CHC Cheepurupalli. 17 min closer, but treatment starts 56 min
later.* Impact and Method keep one decimal: there the figure is the measurement.

### Chips

24px high, 2px radius, 12px text, always words plus state. Capability: solid `--within`
with a tick where the facility has it, outlined `--outside` with a cross where it does
not. Verdict: *In time* / *Too late*. Conditions: *Night*, *Rain*, *Entrapment*.
Freshness: *Checked 41 days ago*, toned by band (fresh `--within`, ageing `--marginal`,
stale or never `--outside`).

### Why? and progressive disclosure

Every operator screen shows the answer, then a *Why?* button that opens the evidence.
Closed by default. Nothing scrolls more than two screen heights: longer content goes in
tabs (Corridor detail, Impact charts, Method) or accordion rows (each section of
METHOD.md and LIMITS.md, closed by default, with every word inside).

### Destinations (decision panel)

The top three, best first, then *Show all 13*. One row per facility:

- name, then *Treated at* with its verdict chip on the right
- *Arrives*, the chance of being moved again, and one capability chip per required
  capability — a dispatcher sees *which* capability is missing, not a score
- The recommendation has a 3px `--chosen` left edge on a 5% tint; the nearest hospital
  (current practice) a `--baseline` edge and a *Nearest* chip
- Every exact figure is in the row's `aria-label`

### Timeline strip

Two horizontal bars on a shared minute scale, 0 to max(140, longest path).

```
CURRENT  ├─2─┼──resp──┼──scene──┼──transport──┤ CHC ├────stabilise────┼──leg 2──┤ ▓
GH60     ├─2─┼──resp──┼──scene──┼──────transport──────┤ ▓
                                                    60 ─────────────────────────
```

- Segments separated by 1px `--paper` gaps, no rounding
- Segment fills: `--ink-3` for dispatch/response/scene, `--baseline` for the
  current-practice transport legs, `--chosen` for the GH60 transport leg,
  `--outside` at 12% for the stabilise-and-transfer block
- The 60-minute mark is a 1px `--outside` vertical rule running through both bars,
  labelled `60` in mono above
- Arrival at definitive care is a 2px solid tick, `--within` if inside 60, `--outside`
  if not
- Rows labelled in words: *Nearest hospital* and *GH60*
- Segment minutes are on hover only; the large strip names a segment below it where it
  fits. The stabilise block is annotated in `--outside`: *50 minutes stuck at a hospital
  that can't treat them* (its minutes, floored)

### Map

- Basemap: muted light, labels only, no terrain shading, no POI icons
- Corridor: 3px `--ink-3` line
- Crash point: 10px square, `--outside`, 1px `--paper` outline. A square, not a pin.
- Facilities: 8px squares. Filled `--within` if capability-complete for the current
  injury, `--marginal` if partial, hollow with `--ink-3` border if none. Size does not
  vary — only fill carries meaning.
- Routes: GH60 2px solid `--chosen`; current practice 2px dashed `--baseline`
  (`4 3` dash array). The transfer leg is the same dash in `--outside`.
- No animation on route draw. No bouncing markers. No pulse.

### Charts

All hand-rolled SVG. Specifications:

**Coverage profile** (corridor screen) — step area, x = km 0–110, y = minutes to
definitive care. Two series: clear (`--ink-3` line) and rain (`--outside` line, fill at
12% only above the 60-minute threshold). Horizontal 60-minute rule in `--outside`. The
rain gap is bracketed below the axis from its first to its last uncovered km (km 34–85)
with a label giving its length in km. Inside the bracket it is two stretches, km 34–54
and km 74–85; the band above draws each in `--outside` and names both.

**Outcome distribution** (impact screen) — two stacked histogram rows, 10-minute bins,
0–140. Bars `--baseline` and `--chosen`. The region beyond 60 min is overlaid with a
12% `--outside` wash in both rows.

**Load distribution** (impact screen) — horizontal bars, one row per destination
facility, two bars per row (current practice `--baseline`, GH60 `--chosen`). Value
labels in mono at the bar end, outside the bar.

**Sensitivity** (impact screen) — single line, x = capability error rate 0–50%,
y = GHCR. Line `--chosen`, 1.5px. Points marked with 4px squares. The 30% point is
annotated with a leader line and the label `realistic — 52.0%`. Y axis starts at 0;
never truncate the axis to exaggerate the slope.

**Agreement grid** (impact screen) — one square per severe case, ten to a row, from
the API's rows. `--chosen` where GH60 changes the destination, `--baseline` at 60%
where it agrees with current practice. A two-item legend and the sentence with
`agreement_n` of `n_severe` sit beneath it.

**Policy columns** (compare screen, inside Why?) — one column per policy, header filled
`--baseline` (current practice) or `--chosen` (GH60) with white text. Each segment of
the path is a bar on one minute scale shared by both columns: transport legs in the
column's colour, stabilise in `--outside`, other segments `--ink-3`.

Every chart carries `n = …` in 10px mono, `--ink-2`, bottom right. No legends where
direct labelling will do. No gridlines except the 60-minute threshold.

### Icons

About a dozen line icons, drawn in `src/components/Icons.tsx`: 24-unit grid, 1.75
stroke, square caps and mitred joins, `currentColor`. No icon library. An icon never
carries meaning alone: the word beside it does, so icons are `aria-hidden`. Used in the
navigation, next to facility names, and for tick and cross in capability lists.

### Status switch

The corridor what-if is a switch per facility: a 36 × 20 track, `--within` with the
knob right when the CT is in service, `--outside` with the knob left when it is out. A
badge beside it says the state in words. One switch at a time.

### Pre-arrival alert

Read across a resuscitation bay: the largest type in the app and four facts only —
*When* (the ETA in whole minutes, 128px), *Who* (the mechanism, and entrapment),
*What* (the profile), *Have ready*. Each required capability gets a tick (`--within`) or
cross (`--outside`) from the receiving facility's `missing` list in the decision, and the
words "listed here" or "not listed here": the record says so, not a verification. The
call time, confidence and the caveat sit small beneath.

---

## Motion

Effectively none. Route and panel changes are instant. The only permitted transition is
a 120ms linear opacity fade when switching the selected incident, to avoid a hard flash.
No easing curves with overshoot, no slide-ins, no stagger.

---

## Accessibility

- Contrast: body text ≥ 7:1 against its surface; all four meaning colours ≥ 4.5:1 on
  `--paper` and on `--surface`
- **Colour is never the only channel.** Within/outside the hour is also carried by the
  figure itself and by a filled vs hollow tick. Capability presence is carried by the
  segment bar shape. A reviewer printing this in greyscale must still be able to read
  every verdict.
- Full keyboard navigation: incidents are a listbox, candidates are a table with roving
  focus, every screen reachable without a mouse
- Focus ring: 2px `--chosen` outline, 1px offset. Never removed.

---

## Print

Build a print stylesheet. Judges print things. On print: drop the map to a static
corridor diagram, drop navigation, keep the timeline strip and the destinations,
keep the provenance banner, force all meaning colours to print-safe equivalents, and set
body to 10pt. One incident per page.
