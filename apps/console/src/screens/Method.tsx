import type { ReactNode } from 'react'
import { useConstants } from '../api/hooks'
import type { Constants } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { Label, Missing, ScreenTitle, Section } from '../components/ui'
import { count, minutes, probability } from '../lib/format'
import { inline, Markdown } from '../lib/markdown'
import methodDoc from '../../../../docs/METHOD.md?raw'
import limitsDoc from '../../../../docs/LIMITS.md?raw'

/** Basis for each constant, read from the constants table in docs/METHOD.md so
 *  the justification is the document's own words. */
function basisFromMethod(doc: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of doc.split(/\r?\n/)) {
    const m = line.match(/^\|\s*`([A-Z_]+)`\s*\|[^|]*\|\s*(.*?)\s*\|\s*$/)
    if (m) out[m[1]] = m[2]
  }
  return out
}

const BASIS = basisFromMethod(methodDoc)

type Row = { name: string; value: string; unit: string }

function rows(c: Constants): Row[] {
  const f = minutes // one decimal, the same rule as every other figure
  return [
    { name: 'GOLDEN_HOUR_MIN', value: f(c.golden_hour_min), unit: 'min' },
    { name: 'T_CALL_TO_DISPATCH', value: f(c.t_call_to_dispatch), unit: 'min' },
    { name: 'T_SCENE_BASE', value: f(c.t_scene_base), unit: 'min' },
    { name: 'T_SCENE_ENTRAPMENT', value: `+${f(c.t_scene_entrapment)}`, unit: 'min' },
    { name: 'T_HANDOVER', value: f(c.t_handover), unit: 'min' },
    { name: 'T_STABILISE', value: `${f(c.t_stabilise_min)}–${f(c.t_stabilise_max)}`, unit: 'min' },
    { name: 'V_HIGHWAY', value: f(c.v_highway), unit: 'km/h' },
    { name: 'V_FEEDER', value: f(c.v_feeder), unit: 'km/h' },
    { name: 'NIGHT_SPEED_FACTOR', value: `×${probability(c.night_speed_factor)}`, unit: '' },
    { name: 'RAIN_SPEED_FACTOR', value: `×${probability(c.rain_speed_factor)}`, unit: '' },
    { name: 'AMBULANCE_BASES_KM', value: c.ambulance_bases_km.map(count).join(', '), unit: 'km' },
  ]
}

function ConstantsTable({ c }: { c: Constants }) {
  return (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <caption className="label pb-1 text-left">Served live by GET /api/constants</caption>
        <thead>
          <tr className="bg-surface-2 text-left">
            <th scope="col" className="label px-2 py-1">Constant</th>
            <th scope="col" className="label px-2 py-1 text-right">Value</th>
            <th scope="col" className="label px-2 py-1">Basis and how to attack it</th>
          </tr>
        </thead>
        <tbody>
          {rows(c).map((r) => (
            <tr key={r.name} className="border-b border-rule">
              <td className="num px-2 py-1 align-top text-[12px]">{r.name}</td>
              <td className="whitespace-nowrap px-2 py-1 text-right align-top">
                <span className="num">{r.value}</span>{r.unit && <span className="unit ml-0.5">{r.unit}</span>}
              </td>
              <td className="px-2 py-1 align-top">
                {r.name === 'GOLDEN_HOUR_MIN'
                  ? 'The golden hour, defined in statute by Section 2(12-A) of the Motor Vehicles Act.'
                  : BASIS[r.name] ? inline(BASIS[r.name]) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// What GH60 is, for a reader who has not seen it: moved here from the old Home screen.
const STAGES = [
  { title: 'Call', body: 'location, hour, what the caller describes' },
  { title: 'Derive', body: 'required capability set, with a confidence' },
  { title: 'Rank', body: 'every facility by expected time to definitive care, counting secondary transfer' },
  { title: 'Dispatch', body: 'destination and pre-arrival notification' },
]

const ARCHITECTURE = [
  { name: 'Console', path: 'apps/console', body: 'React, Vite, TypeScript, Tailwind, MapLibre. Six screens. No routing arithmetic. Falls back to committed fixtures when the API is down.' },
  { via: '↓ HTTP, JSON' },
  { name: 'Decision service', path: 'services/api', body: 'FastAPI and SQLite. Transport and persistence only.' },
  { via: '↓ imports' },
  { name: 'The model', path: 'packages/gh60_core', body: 'One implementation in Python: capability match, P(secondary transfer), arrival time, expected time to definitive care, ranking. Pure functions, tested.' },
  { via: '↑ imports' },
  { name: 'Fixture builders', path: 'tools/build_fixtures.py, tools/build_console_snapshot.py → data/', body: 'Deterministic dataset (the API seed) and the offline snapshot of real API responses.' },
]

function Row({ term, help, children }: { term: string; help?: ReactNode; children: ReactNode }) {
  return (
    <>
      <dt className="flex items-start border-t border-rule py-2"><Label as="span">{term}</Label>{help}</dt>
      <dd className="border-t border-rule py-2">{children}</dd>
    </>
  )
}

function About() {
  return (
    <section aria-label="About GH60" className="max-w-[1040px]">
      <p className="text-[15px] font-medium">Which hospital should this ambulance drive to?</p>
      <p className="mt-1 max-w-[88ch] text-[14px] text-ink-2">
        GH60 is a destination decision layer for road crash victims. It sits inside the 108 dispatch console and ranks
        every reachable facility by expected time to definitive care, not by distance.
      </p>
      <dl className="mt-4 grid grid-cols-[148px_minmax(0,1fr)] gap-x-6 border-b border-rule text-[13px] leading-5">
        <Row term="The problem">
          When someone is critically injured on a highway, the ambulance usually drives to the nearest hospital. The nearest
          hospital is often a community health centre with no CT scanner, no surgeon on duty, no blood bank and no ventilated
          bed. The patient is stabilised and moved again, and that secondary transfer eats the golden hour. The clock that
          matters is time to definitive care. Nobody is choosing the destination.
        </Row>
        <Row term="What GH60 does">
          <ol className="list-decimal space-y-0.5 pl-5">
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
        <Row term="How it works">
          <ol>
            {STAGES.map((st) => (
              <li key={st.title} className="grid grid-cols-[80px_minmax(0,1fr)]"><span className="font-medium">{st.title}</span><span className="text-ink-2">{st.body}</span></li>
            ))}
          </ol>
        </Row>
        <Row term="Architecture" help={<HelpTip k="architecture" />}>
          <table className="w-full border-collapse">
            <tbody>
              {ARCHITECTURE.map((a, i) => a.via
                ? <tr key={i}><td /><td colSpan={2} className="py-0.5 text-[12px] text-ink-3"><span aria-hidden>{a.via.slice(0, 1)}</span>{a.via.slice(1)}</td></tr>
                : (
                  <tr key={i} className="align-top">
                    <th scope="row" className="w-[136px] py-0.5 pr-4 text-left font-medium">{a.name}</th>
                    <td className="num w-[280px] py-0.5 pr-4 text-[12px] text-ink-2">{a.path}</td>
                    <td className="py-0.5">{a.body}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="mt-1 text-ink-2">
            The model exists once, and everything imports it, so the figures on screen and in the pitch cannot drift apart.
          </p>
        </Row>
      </dl>
    </section>
  )
}

export function MethodScreen() {
  const constants = useConstants()
  return (
    <div className="p-6">
      <ScreenTitle sub="The model, every constant, and where it fails. Rendered from docs/METHOD.md and docs/LIMITS.md, unedited.">
        Method and limits
      </ScreenTitle>
      <About />
      <div className="mt-10 grid gap-x-12 gap-y-10 xl:grid-cols-2">
        <Section title="Method" help="method" aria-label="Method">
          <Missing error={constants.error} />
          <Markdown source={methodDoc} slots={constants.data ? { Constants: <ConstantsTable c={constants.data} /> } : {}} />
        </Section>
        <Section title="Limits" help="limits" aria-label="Limits">
          <Markdown source={limitsDoc} />
        </Section>
      </div>
    </div>
  )
}
