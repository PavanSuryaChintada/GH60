import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DEMO_CALL } from '../api/client'
import { useCorridor, useDecision, useImpact, useSensitivity } from '../api/hooks'
import type { Decision, Side } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { useShell } from '../components/Shell'
import { Big, Label, Missing, Num } from '../components/ui'
import { DEMO_SEARCH, lastCase } from '../lib/case'
import { definitiveTone } from '../lib/colors'
import { count, hour, km, minutes, probability } from '../lib/format'
import { VerdictLine } from './Dispatch'
import { GhcrFigures } from './Impact'

const STAGES = [
  { title: 'Call', body: 'Location, hour, and what the caller describes.' },
  { title: 'Derive', body: 'The required capability set, with a confidence. Never a diagnosis.' },
  { title: 'Rank', body: 'Every facility by expected time to definitive care, counting secondary transfer.' },
  { title: 'Dispatch', body: 'The destination, and a pre-arrival notification to the receiving bay.' },
]

const ARCHITECTURE = [
  { name: 'Console', path: 'apps/console', body: 'React, Vite, TypeScript, Tailwind, MapLibre. Home and six screens. No routing arithmetic. Falls back to committed fixtures when the API is down.' },
  { via: '↓ HTTP, JSON' },
  { name: 'Decision service', path: 'services/api', body: 'FastAPI and SQLite. Transport and persistence only.' },
  { via: '↓ imports' },
  { name: 'The model', path: 'packages/gh60_core', body: 'One implementation in Python: capability match, P(secondary transfer), arrival time, expected time to definitive care, ranking. Pure functions, tested.' },
  { via: '↑ imports' },
  { name: 'Fixture builders', path: 'tools/build_fixtures.py, tools/build_console_snapshot.py → data/', body: 'Deterministic dataset (the API seed) and the offline snapshot of real API responses.' },
]

const TONE_TEXT: Record<string, string> = { within: 'text-within', marginal: 'text-marginal', outside: 'text-outside' }
const link = 'underline underline-offset-2 hover:text-ink'
const primary = 'label inline-flex items-center gap-2 border border-ink bg-ink px-5 py-2.5 !text-paper rounded hover:bg-ink-2'
const secondary = 'label inline-flex items-center border border-rule-strong bg-paper px-5 py-2.5 !text-ink rounded hover:border-ink'

export function Home() {
  const { startTour } = useShell()
  const corridor = useCorridor()
  const demo = useDecision({ kind: 'call', call: DEMO_CALL })
  const impact = useImpact()
  const sens = useSensitivity()
  const screens = [
    { label: 'Dispatch', to: `/call?${DEMO_SEARCH}`, line: 'Rank destinations for a call and send the ambulance.' },
    { label: 'Compare', to: lastCase.compare, line: 'The two timelines for one case, minute by minute.' },
    { label: 'Corridor coverage', to: '/corridor', line: 'Where the corridor has no definitive care inside the golden hour, and which facility holds each stretch.' },
    { label: 'Impact', to: '/impact', line: 'Both policies over the seeded incidents, with the figure for stale capability data.' },
    { label: 'Method and limits', to: '/method', line: 'The model, every constant, and where it fails.' },
    { label: 'Pre-arrival', to: '/prearrival', line: 'What the receiving hospital sees before the ambulance arrives.' },
  ]

  return (
    <div className="print-page mx-auto max-w-[1200px] px-6 pb-12 md:px-10">
      {/* ---------------------------------------------------------------- hero */}
      <section className="grid gap-x-16 gap-y-10 py-12 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:py-16">
        <div data-tour="home-intro" className="flex flex-col justify-center">
          <Label as="div">Destination decision layer{corridor.data ? ` · ${corridor.data.name}` : ''}</Label>
          <h1 className="mt-3 max-w-[16ch] font-cond text-[44px] font-semibold leading-[1.05]">
            Which hospital should this ambulance drive to?
          </h1>
          <p className="mt-5 max-w-[52ch] text-[16px] leading-relaxed text-ink-2">
            GH60 is a destination decision layer for road crash victims. It sits inside the 108 dispatch console and ranks
            every reachable facility by expected time to definitive care, not by distance.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to={`/call?${DEMO_SEARCH}`} className={primary}>Open the dispatch console <span aria-hidden>→</span></Link>
            <button type="button" onClick={startTour} className={secondary}>Take the tour</button>
          </div>
          <p className="mt-4 text-[12px] text-ink-3">GH60 ranks and explains. The dispatcher decides.</p>
        </div>

        <div data-tour="demo-call" className="self-center border-t-2 border-ink pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <div className="flex items-center"><Label as="h2">The demo call</Label><HelpTip k="demoCall" /></div>
            {demo.data && (
              <span className="text-[12px] text-ink-2">
                {demo.data.profile_label} · NH-16 km <span className="num">{km(DEMO_CALL.corridor_km)}</span> ·{' '}
                <span className="num">{hour(DEMO_CALL.hour)}</span>
              </span>
            )}
          </div>
          {demo.data ? <DemoTable d={demo.data} /> : <Missing error={demo.error} />}
          {demo.data && (
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <VerdictLine d={demo.data} />
              <Link to={`/compare/call?${DEMO_SEARCH}`} className={`text-[13px] text-ink-2 ${link}`}>See both timelines</Link>
            </div>
          )}
        </div>
      </section>

      {/* ---------------------------------------------------------------- results */}
      <section aria-label="Results" className="border-y border-rule py-8">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 className="font-cond text-[20px] font-semibold">
            {impact.data ? <>Across <Num value={count(impact.data.n_severe)} className="text-[20px]" /> severe incidents on the corridor</> : 'Across the seeded incidents'}
          </h2>
          <Link to="/impact" className={`text-[13px] text-ink-2 ${link}`}>See the impact screen</Link>
        </div>
        {impact.data ? (
          <div className="grid gap-y-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            <GhcrFigures impact={impact.data} sensitivity={sens.data} layout="row" />
            <div className="xl:border-l xl:border-rule xl:pl-6">
              <Label as="div" className="mb-2">Mean time to definitive care</Label>
              <div className="text-[13px] text-ink-2">GH60</div>
              <Big value={minutes(impact.data.mean_definitive_gh60_min)} unit="min" />
              <p className="mt-1 text-[13px] text-ink-2">
                against <Num value={minutes(impact.data.mean_definitive_baseline_min)} unit="min" /> under current practice
              </p>
            </div>
          </div>
        ) : <Missing error={impact.error} />}
      </section>

      {/* ---------------------------------------------------------------- how it works */}
      <section aria-label="How it works" className="py-12">
        <h2 className="font-cond text-[20px] font-semibold">How it works</h2>
        <ol className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-4">
          {STAGES.map((st, i) => (
            <li key={st.title} className="border-t border-ink pt-3">
              <span className="num text-[12px] text-ink-3">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-1 text-[15px] font-semibold">{st.title}</h3>
              <p className="mt-1 text-[13px] leading-normal text-ink-2">{st.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------------------------------------------------------------- about */}
      <section aria-label="About GH60" className="border-t border-rule py-12">
        <h2 className="font-cond text-[20px] font-semibold">About GH60</h2>
        <dl className="mt-6 border-b border-rule text-[14px] leading-relaxed">
          <Row term="The problem">
            When someone is critically injured on a highway, the ambulance usually drives to the nearest hospital. The nearest
            hospital is often a community health centre with no CT scanner, no surgeon on duty, no blood bank and no ventilated
            bed. The patient is stabilised and moved again, and that secondary transfer eats the golden hour. The clock that
            matters is time to definitive care. Nobody is choosing the destination.
          </Row>
          <Row term="What GH60 does">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Scores facility capability: CT and its hours, neurosurgery, orthopaedics, general surgery, blood bank, ventilated ICU, burns, occupancy, each with a last-verified date.</li>
              <li>Derives the required capability set from what the caller describes, with a confidence. It never produces a diagnosis.</li>
              <li>Costs the secondary transfer: the chance each facility stabilises and moves the patient on, and what that second journey costs.</li>
              <li>Notifies the receiving bay with the patient profile and ETA before the ambulance arrives.</li>
            </ol>
          </Row>
          <Row term="Who uses it">
            The 108 emergency dispatcher, at the moment of vehicle assignment. The ambulance crew sees the destination on its
            existing terminal. The receiving hospital sees the pre-arrival notification. GH60 ranks and explains. The dispatcher decides.
          </Row>
          <Row term="Architecture" help={<HelpTip k="architecture" />}>
            <table className="w-full border-collapse text-[13px]">
              <tbody>
                {ARCHITECTURE.map((a, i) => a.via
                  ? <tr key={i}><td colSpan={3} className="py-0.5 pl-1 text-[12px] text-ink-3"><span aria-hidden>{a.via.slice(0, 1)}</span>{a.via.slice(1)}</td></tr>
                  : (
                    <tr key={i} className="align-top">
                      <th scope="row" className="w-[148px] py-1 pr-4 text-left font-semibold">{a.name}</th>
                      <td className="py-1">
                        <div className="num text-[12px] text-ink-2">{a.path}</div>
                        <div>{a.body}</div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="mt-2 text-[13px] text-ink-2">
              The model exists once, and everything imports it, so the figures on screen and in the pitch cannot drift apart.
            </p>
          </Row>
          <Row term="Where it fails">
            Capability values are illustrative, not verified against the state health directory. In rain, stretches of the
            corridor have no facility that can treat a head injury inside the golden hour under any routing: routing is not a
            substitute for a trauma centre. Stale capability records send ambulances to the wrong place, which is why the
            impact figure is always shown with its stale-data figure.
            <span className="mt-2 flex flex-wrap gap-x-5 text-[13px]">
              <Link to="/method" className={link}>Method and limits</Link>
              <Link to="/corridor?condition=rain" className={link}>Corridor coverage in rain</Link>
            </span>
          </Row>
        </dl>
      </section>

      {/* ---------------------------------------------------------------- screens */}
      <section aria-label="Explore the console" className="py-12 pt-4">
        <h2 className="font-cond text-[20px] font-semibold">Explore the console</h2>
        <ul className="mt-6 border-t border-rule">
          {screens.map((s) => (
            <li key={s.label} className="border-b border-rule">
              <Link to={s.to} className="group grid items-baseline gap-x-8 py-3 md:grid-cols-[220px_minmax(0,1fr)_auto]">
                <span className="text-[15px] font-medium group-hover:underline group-hover:underline-offset-2">{s.label}</span>
                <span className="text-[13px] text-ink-2">{s.line}</span>
                <span aria-hidden className="hidden text-ink-3 group-hover:text-ink md:inline">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className="border-t border-rule pt-6 text-[12px] text-ink-3">
        <p>Proof of concept for the Road Safety Innovation Challenge &amp; Hackathon 2027, IIT Madras.</p>
        <p className="mt-1">Capability values are illustrative and are not verified against the state health directory.</p>
      </footer>
    </div>
  )
}

function Row({ term, help, children }: { term: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-2 border-t border-rule py-6 md:grid-cols-[220px_minmax(0,1fr)]">
      <dt className="flex items-start"><span className="text-[15px] font-semibold">{term}</span>{help}</dt>
      <dd className="max-w-[72ch]">{children}</dd>
    </div>
  )
}

/** The demo call, both policies, every figure from the decision service. */
function DemoTable({ d }: { d: Decision }) {
  const rows: { name: string; side: Side; tone: string }[] = [
    { name: 'Current practice', side: d.baseline, tone: 'border-l-baseline' },
    { name: 'GH60', side: d.recommendation, tone: 'border-l-chosen' },
  ]
  const th = 'label px-2 py-1.5 text-right'
  return (
    <table className="mt-3 w-full border-collapse text-[13px]">
      <caption className="sr-only">The demo call under current practice and under GH60</caption>
      <thead>
        <tr className="bg-surface-2">
          <th scope="col" className="label px-2 py-1.5 text-left">Destination</th>
          <th scope="col" className={th}>Arrive</th>
          <th scope="col" className={th}>Match</th>
          <th scope="col" className={th}>P(xfer)</th>
          <th scope="col" className={th}>Definitive</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, side, tone }) => (
          <tr key={name} className={`border-b border-l-2 border-b-rule ${tone}`}>
            <th scope="row" className="px-2 py-3 text-left font-normal">
              <div className="label">{name}</div>
              <div className="mt-0.5 font-medium leading-snug">{side.facility_name}</div>
            </th>
            <td className="num px-2 py-3 text-right">{minutes(side.arrival_min)}</td>
            <td className="num px-2 py-3 text-right">{probability(side.capability_match)}</td>
            <td className="num px-2 py-3 text-right">{probability(side.p_transfer)}</td>
            <td className="whitespace-nowrap px-2 py-3 text-right">
              <Num value={minutes(side.expected_definitive_min)} unit="min"
                className={`text-[22px] font-medium ${TONE_TEXT[definitiveTone(side.expected_definitive_min, d.golden_hour_min)]}`} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
