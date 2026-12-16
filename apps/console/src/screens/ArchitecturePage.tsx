import type { ReactNode } from 'react'
import { BASE } from '../api/client'
import { Group, REPO, Section, SiteFooter, SiteHeader, StepNo, link, wrap } from '../components/Site'
import { Label } from '../components/ui'

// /architecture: how GH60 is built, for a technical reader. Static prose from
// docs/ARCHITECTURE.md, the manifests and the code; no figures, so no API calls
// beyond the shared header and footer.

type Part = { name: string; path?: string; tech: string; note: string }
type Layer = { name: string; role: string; parts: Part[]; edge?: string; model?: boolean }

const LAYERS: Layer[] = [
  {
    name: 'Browser', role: 'What people see. No routing arithmetic.',
    parts: [
      { name: 'Public page', path: '/ and /architecture', tech: 'React · Tailwind', note: 'Results, how it works, limits. Every figure comes from the API.' },
      { name: 'Console', path: '/console', tech: 'React Router 6', note: 'Dispatch (the console opens here), Compare, Corridor, Impact, Method and limits, Pre-arrival, Overview. Tour and help on every panel.' },
      { name: 'Data client', path: 'src/api/', tech: 'TanStack Query 5 · fetch', note: 'Typed hooks. Nothing refetches on its own. On a network failure it serves the committed snapshot and says OFFLINE.' },
      { name: 'Map', path: 'MapView.tsx', tech: 'MapLibre GL 6', note: 'Labels-only basemap. On a tile or WebGL failure, the corridor on a graticule with the same layers.' },
    ],
  },
  {
    name: 'Hosting', role: 'Where it runs.', edge: 'HTTP · JSON',
    parts: [
      { name: 'Console service', path: 'apps/console', tech: 'Vercel · Vite static build', note: 'dist/ served as is; every path rewrites to index.html. API base empty, so same origin.' },
      { name: 'API service', path: 'services.api.main:app', tech: 'Vercel · FastAPI', note: '/api/*, /docs and /openapi.json route here.' },
      { name: 'Local', path: 'two terminals', tech: 'Vite :5173 · uvicorn :8000', note: 'No Docker, no Postgres, no API keys, no network at run time.' },
    ],
  },
  {
    name: 'API', role: 'Transport and persistence only.', edge: 'rewrites /api/*',
    parts: [
      { name: 'Routes', path: 'services/api/main.py', tech: 'FastAPI', note: 'Reference, decision and analysis endpoints. Interactive docs at /docs.' },
      { name: 'Validation', path: 'main.py', tech: 'Pydantic v2', note: 'An ad-hoc call is checked: corridor km, hour, a known injury profile.' },
      { name: 'Persistence', path: 'services/api/db.py', tech: 'sqlite3, no ORM', note: 'Creates and seeds the database on first boot. Records every capability change and every decision shown.' },
    ],
  },
  {
    name: 'Model', role: 'THE MODEL. One implementation, imported everywhere.', edge: 'imports', model: true,
    parts: [
      { name: 'constants.py', path: 'packages/gh60_core', tech: 'Python stdlib', note: 'Every assumption: speeds, scene and handover times, the transfer curve, the golden hour, the seed.' },
      { name: 'profiles.py', path: 'packages/gh60_core', tech: 'Python stdlib', note: 'Injury profile to required capability set, with a confidence. Never a diagnosis.' },
      { name: 'model.py', path: 'packages/gh60_core', tech: 'Pure functions', note: 'capability_match, p_transfer, arrival_min, expected_definitive_min, rank, baseline_choice, gh60_choice, decide.' },
    ],
  },
  {
    name: 'Data', role: 'Generated, committed, reproducible.', edge: 'seeded from fixtures the model builds',
    parts: [
      { name: 'Database', path: 'gh60.db (/tmp on Vercel)', tech: 'SQLite', note: 'Facility capability is mutable state, so a CT outage changes every decision. Reseeds on a cold start.' },
      { name: 'Fixtures', path: 'data/*.json', tech: 'JSON', note: 'Corridor, facilities, injury profiles, incidents, results, coverage, summary.' },
      { name: 'Builders', path: 'tools/', tech: 'Python', note: 'build_fixtures.py imports the model and is deterministic. build_console_snapshot.py captures every API response for offline use.' },
    ],
  },
]

const STACK: [string, string, string, string][] = [
  ['Frontend', 'React', '^18.3.1', 'Function components and hooks'],
  ['Frontend', 'TypeScript', '^7.0.2', 'Strict mode'],
  ['Frontend', 'Vite', '^8.4.4', 'Dev server and production build'],
  ['Frontend', 'Tailwind CSS', '^3.4.19', 'Tokens from docs/DESIGN.md; the palette is replaced, not extended'],
  ['Frontend', 'React Router', '^6.30.6', 'Console routes under /console'],
  ['Frontend', 'TanStack Query', '^5.108.7', 'API cache and request state'],
  ['Frontend', 'MapLibre GL JS', '^6.22.0', 'Corridor map, loaded only when a map is shown'],
  ['Frontend', 'SVG, hand-rolled', 'none', 'Every chart; no chart library'],
  ['Frontend', 'IBM Plex Sans, Condensed, Mono', 'self-hosted woff2', 'Renders identically with no network'],
  ['Backend', 'Python', '3.10+', 'API, model and tools'],
  ['Backend', 'FastAPI', '>=0.115', 'Routes and OpenAPI docs'],
  ['Backend', 'Pydantic', '>=2.9', 'Request validation'],
  ['Backend', 'Uvicorn', '>=0.30', 'ASGI server'],
  ['Backend', 'SQLite (sqlite3)', 'stdlib', 'Storage and audit trail, no ORM'],
  ['Model', 'gh60_core', 'stdlib only', 'The routing model: pure functions, no I/O'],
  ['Testing', 'pytest, httpx', '>=8.0, >=0.27', 'Model and API tests'],
  ['Testing', 'Vitest, Testing Library, jsdom', '^5.1.2, ^16.3.3, ^29.1.1', 'Console and public page tests'],
  ['Hosting', 'Vercel services', 'vercel.json', 'Console as a static build, API as a FastAPI service'],
]

const API: [string, string, string][] = [
  ['GET', '/health', 'Health check'],
  ['GET', '/api/constants', 'Every modelling assumption, so the UI never hardcodes one'],
  ['GET', '/api/corridor', 'The corridor and its anchor points'],
  ['GET', '/api/facilities', 'Every facility: capability, occupancy, last-verified age'],
  ['GET', '/api/facilities/{facility_id}', 'One facility'],
  ['GET', '/api/injury-profiles', 'Injury profiles and their required capability sets'],
  ['GET', '/api/incidents', 'The seeded incident set'],
  ['GET', '/api/incidents/{incident_id}', 'One incident'],
  ['GET', '/api/incidents/{incident_id}/decision', 'Rank every facility for a seeded incident, against current capability'],
  ['POST', '/api/decide', 'Decide for a crash that is not in the seeded set'],
  ['PATCH', '/api/facilities/{facility_id}/capability', 'Change what a facility can do, and see the corridor re-decide'],
  ['POST', '/api/reset', 'Restore seeded capability values between demo runs'],
  ['GET', '/api/coverage', 'Time to definitive care from every kilometre; ?disable= is a what-if, never stored'],
  ['GET', '/api/impact', 'Both policies over the whole incident set, computed live'],
  ['GET', '/api/sensitivity', 'How far the headline falls as capability records go stale'],
  ['GET', '/api/prearrival/{incident_id}', 'What the receiving trauma bay is shown before the ambulance arrives'],
]

const TABLES: [string, string][] = [
  ['corridor', 'The corridor, its length and provenance'],
  ['corridor_anchor', 'Named points along it, with km and coordinates'],
  ['facility', 'Capability, occupancy and last-verified date; mutable on purpose'],
  ['capability_change', 'Every change: field, old and new value, who, why, when. The audit trail'],
  ['injury_profile', 'Required capability set with a confidence; never a diagnosis'],
  ['incident', 'The seeded incident set'],
  ['decision', 'What the dispatcher was shown, with the capability snapshot behind it; never overwritten'],
  ['prearrival_notice', 'Notices to the receiving facility: ETA, required capabilities, acknowledgement'],
]

const CALL_STEPS = [
  'The dispatcher enters the call on Dispatch: corridor km, hour, injury profile, rain, entrapment.',
  'The useDecision hook asks api/client.ts, which sends POST /api/decide.',
  'Pydantic validates the call; db.py reads every facility with its current capability.',
  'gh60_core.decide scores every facility: arrival time, capability match, P(secondary transfer), expected time to definitive care.',
  'The response carries current practice and GH60 side by side, with timelines, the ranked candidates, the confidence and the provenance warning.',
  'The console draws the answer, the timeline strip, the map and the verdict.',
]

const SWITCH_STEPS = [
  'On Corridor, a viewer switches off the CT scanner at a facility.',
  'PATCH /api/facilities/{id}/capability updates the facility and appends a capability_change row.',
  'Coverage, impact and every decision are computed again from the changed record.',
  'The corridor re-decides on screen. Reset sends POST /api/reset and restores the seeded values.',
]

const RESILIENCE = [
  ['Dead API', 'The client serves data/console_snapshot.json, real responses captured from the API, and shows one banner: OFFLINE — SERVING COMMITTED FIXTURES.'],
  ['Dead tile server', 'The map falls back to the corridor drawn on a blank canvas with a faint graticule and the same layers.'],
  ['No network at all', 'IBM Plex is self-hosted. No CDN, no Google Fonts, no external script.'],
  ['Drift', 'The model exists once. A test fails if the offline snapshot no longer matches the live API.'],
]

const TESTS = [
  ['pytest', 'The model and every endpoint. The headline figures are pinned, so a change that moves them fails.'],
  ['Vitest', 'Offline mode, the rule that 84% never shows without 52%, the tour, every help text free of figures, the public page.'],
]

const PILOT: { name: string; note: string; gh60?: boolean }[][] = [
  [{ name: '108 caller', note: 'The crash call' }],
  [{ name: '108 dispatch console', note: 'Existing system, unchanged' }],
  [{ name: 'GH60 decision API', note: 'The only new component: capability match, transfer cost, ranking', gh60: true }],
  [
    { name: 'Capability register', note: 'HFR facility IDs, PM-JAY empanelment, state directory, bed status' },
    { name: 'Travel time service', note: 'OSM road graph, 108 GPS traces, time-of-day and weather multipliers' },
  ],
  [{ name: 'Pre-arrival notification', note: 'To the receiving trauma bay display' }],
]

const SUBNAV = [
  ['#system', 'System'], ['#stack', 'Tech stack'], ['#flow', 'Request flow'], ['#api', 'API'],
  ['#data', 'Data'], ['#quality', 'Resilience and tests'], ['#pilot', 'Pilot'],
]

const th = 'label px-3 py-2 text-left'
const td = 'px-3 py-2 align-top'

export function ArchitecturePage() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader current="/architecture" />
      <main>
        <section className={`${wrap} py-16 md:py-20`}>
          <Label as="div" className="!text-chosen">Architecture</Label>
          <h1 className="mt-4 max-w-[24ch] font-cond text-[34px] font-semibold leading-[1.1] md:text-[44px]">How GH60 is built.</h1>
          <p className="mt-5 max-w-[65ch] text-[18px] leading-relaxed text-ink-2">
            Three layers and one model. The routing model exists once, in Python, and everything imports it: the API, the
            fixture builder and, through the API, both web pages. Two copies of a model drift; this layout makes that impossible.
          </p>
          <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
            {SUBNAV.map(([href, label]) => <a key={href} href={href} className={link}>{label}</a>)}
          </nav>
        </section>

        <Section id="system" label="System" title="Every moving part, from the browser to the model." tint>
          <Layers />
        </Section>

        <Section id="stack" label="Tech stack" title="Every technology, and what it does here.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-[14px]">
              <thead><tr className="bg-surface-2"><th className={th}>Layer</th><th className={th}>Technology</th><th className={th}>Version</th><th className={th}>Role</th></tr></thead>
              <tbody>
                {STACK.map(([layer, tech, version, role]) => (
                  <tr key={tech} className={`border-b border-rule ${layer === 'Model' ? 'bg-chosen/5' : ''}`}>
                    <td className={`${td} text-ink-2`}>{layer}</td>
                    <td className={`${td} font-medium ${layer === 'Model' ? 'text-chosen' : ''}`}>{tech}</td>
                    <td className={`${td} num text-[13px] text-ink-2`}>{version}</td>
                    <td className={`${td} text-ink-2`}>{role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[13px] text-ink-2">Versions are the ranges declared in apps/console/package.json and services/api/requirements.txt.</p>
        </Section>

        <Section id="flow" label="Request flow" title="One call, and one capability change, end to end." tint>
          <div className="grid gap-12 xl:grid-cols-2">
            <Group label="The path of one call">
              <Steps steps={CALL_STEPS} />
              <div className="mt-5 border-l-2 border-marginal bg-paper px-4 py-3 text-[14px] leading-relaxed text-ink-2">
                <span className="font-semibold text-ink">If the API is unreachable:</span> the client looks up the same call in the
                committed snapshot and shows the OFFLINE banner. A call outside the snapshot says it needs the live API.
              </div>
            </Group>
            <Group label="Capability is a parameter">
              <Steps steps={SWITCH_STEPS} />
              <p className="mt-5 text-[14px] leading-relaxed text-ink-2">
                The what-if on Corridor (<span className="num">?disable=</span>) computes the same without writing anything.
              </p>
            </Group>
          </div>
        </Section>

        <Section id="api" label="API" title="Sixteen routes, one service.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-[14px]">
              <thead><tr className="bg-surface-2"><th className={th}>Method</th><th className={th}>Path</th><th className={th}>What it does</th></tr></thead>
              <tbody>
                {API.map(([method, path, what]) => (
                  <tr key={method + path} className="border-b border-rule">
                    <td className={`${td} num text-[13px] font-medium`}>{method}</td>
                    <td className={`${td} num text-[13px]`}>{path}</td>
                    <td className={`${td} text-ink-2`}>{what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[13px] text-ink-2">
            Every response shape: <a href={`${REPO}/blob/main/docs/API_CONTRACT.md`} className={link}>docs/API_CONTRACT.md</a>.
            Live and interactive at <a href={`${BASE}/docs`} className={link}>/docs</a>.
          </p>
        </Section>

        <Section id="data" label="Data" title="SQLite for the state, committed JSON for everything else." tint>
          <div className="grid gap-12 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <Group label="Tables, services/api/schema.sql">
              <dl className="divide-y divide-rule border-y border-rule">
                {TABLES.map(([name, what]) => (
                  <div key={name} className="grid gap-x-6 gap-y-1 py-2.5 md:grid-cols-[180px_minmax(0,1fr)]">
                    <dt className="num text-[13px] font-medium">{name}</dt>
                    <dd className="text-[14px] text-ink-2">{what}</dd>
                  </div>
                ))}
              </dl>
            </Group>
            <Group label="Why SQLite">
              <p className="text-[15px] leading-relaxed text-ink-2">
                The proof of concept is scored on being reproducible from the repository. SQLite is one command: no Docker, no
                connection string, no service to start. The database seeds itself on first boot from the committed fixtures, and
                nothing in the schema blocks a move to Postgres in a pilot.
              </p>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
                The fixtures are rebuilt by <span className="num text-[13px]">tools/build_fixtures.py</span>, deterministic and seeded,
                so re-running it reproduces the same dataset and the same headline figures.
              </p>
            </Group>
          </div>
        </Section>

        <Section id="quality" label="Resilience and tests" title="The demo survives a dead network and a dead backend.">
          <div className="grid gap-12 xl:grid-cols-2">
            <Group label="Resilience">
              <Pairs items={RESILIENCE} />
            </Group>
            <Group label="Tests">
              <Pairs items={TESTS} />
            </Group>
          </div>
        </Section>

        <Section id="pilot" label="Pilot" title="What it becomes: a panel, not a system." tint
          lead="Not built. This is the deployment path. The model moves behind a load balancer unchanged, and the capability register replaces db.py without touching it.">
          <Pilot />
        </Section>
      </main>
      <SiteFooter />
    </div>
  )
}

/** Layers top to bottom, each joined to the one above by a labelled arrow. */
function Layers() {
  return (
    <ol>
      {LAYERS.map((l) => (
        <li key={l.name}>
          {l.edge && <Edge label={l.edge} />}
          <div className={`grid gap-4 border-t-2 px-4 py-5 md:grid-cols-[180px_minmax(0,1fr)] ${l.model ? 'border-chosen bg-chosen/5' : 'border-ink bg-paper'}`}>
            <div>
              <div className={`font-cond text-[20px] font-semibold ${l.model ? 'text-chosen' : ''}`}>{l.name}</div>
              <div className="mt-1 text-[13px] leading-snug text-ink-2">{l.role}</div>
            </div>
            <ul className={`grid gap-3 md:grid-cols-2 ${l.parts.length === 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
              {l.parts.map((p) => (
                <li key={p.name} className={`border bg-paper p-3 ${l.model ? 'border-chosen/40' : 'border-rule-strong'}`}>
                  <div className="text-[14px] font-semibold">{p.name}</div>
                  {p.path && <div className="num mt-0.5 break-words text-[12px] text-ink-2">{p.path}</div>}
                  <div className="mt-2 text-[12px] font-medium text-ink">{p.tech}</div>
                  <p className="mt-1 text-[13px] leading-snug text-ink-2">{p.note}</p>
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  )
}

function Edge({ label }: { label: string }) {
  return (
    <div aria-hidden className="flex items-center gap-3 py-1.5 pl-[22px]">
      <span className="flex flex-col items-center text-ink-2"><span className="h-5 w-px bg-ink-2" /><span className="-mt-1 text-[11px] leading-none">▼</span></span>
      <span className="num text-[12px] text-ink-2">{label}</span>
    </div>
  )
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-4">
      {steps.map((s, n) => (
        <li key={s} className="flex gap-4">
          <StepNo n={n + 1} />
          <p className="pt-0.5 text-[15px] leading-relaxed">{s}</p>
        </li>
      ))}
    </ol>
  )
}

function Pairs({ items }: { items: string[][] }) {
  return (
    <dl className="divide-y divide-rule border-y border-rule">
      {items.map(([k, v]) => (
        <div key={k} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[160px_minmax(0,1fr)]">
          <dt className="text-[14px] font-semibold">{k}</dt>
          <dd className="text-[14px] leading-relaxed text-ink-2">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Pilot() {
  const node = (n: { name: string; note: string; gh60?: boolean }): ReactNode => (
    <div key={n.name} className={`border px-4 py-3 ${n.gh60 ? 'border-chosen bg-chosen/5' : 'border-rule-strong bg-paper'}`}>
      <div className={`text-[15px] font-semibold ${n.gh60 ? 'text-chosen' : ''}`}>{n.name}</div>
      <div className="mt-0.5 text-[13px] text-ink-2">{n.note}</div>
    </div>
  )
  return (
    <ol className="max-w-[760px]">
      {PILOT.map((row, n) => (
        <li key={n}>
          {n > 0 && <Edge label="" />}
          <div className={`grid gap-3 ${row.length > 1 ? 'md:grid-cols-2' : ''}`}>{row.map(node)}</div>
        </li>
      ))}
    </ol>
  )
}
