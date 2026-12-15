import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { useImpact, useSensitivity } from '../api/hooks'
import { HelpTip } from '../components/HelpTip'
import { useShell } from '../components/Shell'
import { Label, Missing, Panel, ScreenTitle } from '../components/ui'
import { DEMO_SEARCH, lastCase } from '../lib/case'
import { HELP } from '../lib/help'
import { GhcrFigures } from './Impact'

const STAGES = [
  { title: 'Call', body: 'location, hour, what the caller describes' },
  { title: 'Derive', body: 'required capability set, with a confidence' },
  { title: 'Rank', body: 'every facility by expected time to definitive care, counting secondary transfer' },
  { title: 'Dispatch', body: 'destination and pre-arrival notification' },
]

const ARCHITECTURE = [
  { name: 'Console', path: 'apps/console', body: 'React, Vite, TypeScript, Tailwind, MapLibre. Home and six screens. No routing arithmetic. Falls back to committed fixtures when the API is down.' },
  { arrow: '↓', via: 'HTTP, JSON' },
  { name: 'Decision service', path: 'services/api', body: 'FastAPI and SQLite. Transport and persistence only.' },
  { arrow: '↓', via: 'imports' },
  { name: 'The model', path: 'packages/gh60_core', body: 'One implementation in Python: capability match, P(secondary transfer), arrival time, expected time to definitive care, ranking. Pure functions, tested.' },
  { arrow: '↑', via: 'imports' },
  { name: 'Fixture builders', path: 'tools/build_fixtures.py, tools/build_console_snapshot.py → data/', body: 'Deterministic dataset (the API seed) and the offline snapshot of real API responses.' },
]

const link = 'underline underline-offset-2'

export function Home() {
  const { startTour } = useShell()
  const impact = useImpact()
  const sens = useSensitivity()
  const screens = [
    { label: 'Dispatch', to: `/call?${DEMO_SEARCH}`, line: HELP.answer.screen },
    { label: 'Compare', to: lastCase.compare, line: HELP.compare.screen },
    { label: 'Corridor coverage', to: '/corridor', line: HELP.corridorBand.screen },
    { label: 'Impact', to: '/impact', line: HELP.ghcr.screen },
    { label: 'Method and limits', to: '/method', line: HELP.limits.screen },
    { label: 'Pre-arrival', to: '/prearrival', line: HELP.prearrival.screen },
  ]

  return (
    <div className="print-page p-6">
      <div data-tour="home-intro">
        <ScreenTitle sub={<span className="block max-w-[72ch]">
          GH60 is a destination decision layer for road crash victims. It sits inside the 108 dispatch console and ranks
          every reachable facility by expected time to definitive care, not by distance.
        </span>}>
          Which hospital should this ambulance drive to?
        </ScreenTitle>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Link to={`/call?${DEMO_SEARCH}`} className="label border border-ink bg-ink px-4 py-2 !text-paper rounded hover:bg-ink-2">
            Open the dispatch console
          </Link>
          <button type="button" onClick={startTour}
            className="label border border-rule-strong bg-paper px-4 py-2 !text-ink rounded hover:bg-surface-2">
            Take the tour
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-px bg-rule xl:grid-cols-2">
        <Panel>
          <Label as="h2" className="mb-2">The problem</Label>
          <p className="max-w-[72ch] text-[13px]">
            When someone is critically injured on a highway, the ambulance usually drives to the nearest hospital. The nearest
            hospital is often a community health centre with no CT scanner, no surgeon on duty, no blood bank and no ventilated
            bed. The patient is stabilised and moved again, and that secondary transfer eats the golden hour. The clock that
            matters is time to definitive care. Nobody is choosing the destination.
          </p>
        </Panel>
        <Panel>
          <Label as="h2" className="mb-2">What GH60 does</Label>
          <ol className="max-w-[72ch] list-decimal space-y-1 pl-5 text-[13px]">
            <li>Scores facility capability: CT and its hours, neurosurgery, orthopaedics, general surgery, blood bank, ventilated ICU, burns, occupancy, each with a last-verified date.</li>
            <li>Derives the required capability set from what the caller describes, with a confidence. It never produces a diagnosis.</li>
            <li>Costs the secondary transfer: the chance each facility stabilises and moves the patient on, and what that second journey costs.</li>
            <li>Notifies the receiving bay with the patient profile and ETA before the ambulance arrives.</li>
          </ol>
        </Panel>
        <Panel>
          <Label as="h2" className="mb-2">Who uses it</Label>
          <p className="max-w-[72ch] text-[13px]">
            The 108 emergency dispatcher, at the moment of vehicle assignment. The ambulance crew sees the destination on its
            existing terminal. The receiving hospital sees the pre-arrival notification. GH60 ranks and explains. The dispatcher decides.
          </p>
        </Panel>
        <Panel>
          <Label as="h2" className="mb-2">How it works</Label>
          <div className="flex flex-col gap-2 md:flex-row md:items-stretch">
            {STAGES.map((s, i) => (
              <Fragment key={s.title}>
                {i > 0 && <span aria-hidden className="self-center text-ink-3">→</span>}
                <div className="min-w-0 flex-1 border border-rule-strong bg-paper p-3">
                  <Label as="h3" className="mb-1">{s.title}</Label>
                  <p className="text-[13px] text-ink-2">{s.body}</p>
                </div>
              </Fragment>
            ))}
          </div>
        </Panel>
      </div>

      <Panel className="mt-px border border-rule">
        {impact.data ? <GhcrFigures impact={impact.data} sensitivity={sens.data} /> : <Missing error={impact.error} />}
        <Link to="/impact" className={`mt-3 inline-block text-[13px] ${link}`}>See the impact screen</Link>
      </Panel>

      <Panel className="mt-px border border-rule">
        <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">Architecture</Label><HelpTip k="architecture" /></div>
        <div className="max-w-[760px]">
          {ARCHITECTURE.map((a, i) => a.arrow
            ? <p key={i} className="py-1 text-center text-[12px] text-ink-3"><span aria-hidden>{a.arrow}</span> {a.via}</p>
            : (
              <div key={i} className="border border-rule-strong bg-paper p-3">
                <p className="text-[13px] font-medium">{a.name} <span className="num ml-2 text-[12px] font-normal text-ink-2">{a.path}</span></p>
                <p className="mt-1 text-[13px]">{a.body}</p>
              </div>
            ))}
        </div>
        <p className="mt-3 max-w-[72ch] text-[13px] text-ink-2">
          The model exists once, and everything imports it, so the figures on screen and in the pitch cannot drift apart.
        </p>
      </Panel>

      <Panel className="mt-px border border-rule">
        <Label as="h2" className="mb-2">Where it fails</Label>
        <p className="max-w-[72ch] text-[13px]">
          Capability values are illustrative, not verified against the state health directory. In rain, stretches of the
          corridor have no facility that can treat a head injury inside the golden hour under any routing: routing is not a
          substitute for a trauma centre. Stale capability records send ambulances to the wrong place, which is why the
          impact figure is always shown with its stale-data figure.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 text-[13px]">
          <Link to="/method" className={link}>Method and limits</Link>
          <Link to="/corridor?condition=rain" className={link}>Corridor coverage</Link>
        </p>
      </Panel>

      <Panel className="mt-px border border-rule">
        <Label as="h2" className="mb-2">Screens</Label>
        <dl className="grid grid-cols-[160px_minmax(0,1fr)] gap-x-4 gap-y-1 text-[13px]">
          {screens.map((s) => (
            <Fragment key={s.label}>
              <dt><Link to={s.to} className={link}>{s.label}</Link></dt>
              <dd className="text-ink-2">{s.line}</dd>
            </Fragment>
          ))}
        </dl>
      </Panel>
    </div>
  )
}
