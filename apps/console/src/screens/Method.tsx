import { useConstants } from '../api/hooks'
import type { Constants } from '../api/types'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HelpTip } from '../components/HelpTip'
import { Chip, Missing, ScreenTitle, Tabs } from '../components/ui'
import { count, minutes, probability } from '../lib/format'
import { inline, Markdown, sections } from '../lib/markdown'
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

/** The constants, sortable by name or value. Values sort by their first figure. */
function ConstantsTable({ c }: { c: Constants }) {
  const [sort, setSort] = useState<{ by: 'name' | 'value'; asc: boolean }>({ by: 'name', asc: true })
  const first = (v: string) => parseFloat(v.replace(/^[^\d.-]+/, ''))
  const list = rows(c).sort((a, b) => {
    const d = sort.by === 'name' ? a.name.localeCompare(b.name) : first(a.value) - first(b.value)
    return sort.asc ? d : -d
  })
  const head = (by: 'name' | 'value', label: string, right = false) => (
    <th scope="col" aria-sort={sort.by === by ? (sort.asc ? 'ascending' : 'descending') : 'none'} className={`px-2 py-1 ${right ? 'text-right' : ''}`}>
      <button type="button" onClick={() => setSort({ by, asc: sort.by === by ? !sort.asc : true })}
        className="label inline-flex items-center gap-1 hover:underline">
        {label}<span aria-hidden className="text-ink-2">{sort.by === by ? (sort.asc ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  )
  return (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <caption className="label pb-1 text-left">Served live by GET /api/constants · select a column to sort</caption>
        <thead>
          <tr className="bg-surface-2 text-left">
            {head('name', 'Constant')}
            {head('value', 'Value', true)}
            <th scope="col" className="label px-2 py-1">Basis and how to attack it</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.name} className="border-b border-rule">
              <td className="num px-2 py-1.5 align-top text-[12px]">{r.name}</td>
              <td className="whitespace-nowrap px-2 py-1.5 text-right align-top">
                <span className="num">{r.value}</span>{r.unit && <span className="unit ml-0.5">{r.unit}</span>}
              </td>
              <td className="px-2 py-1.5 align-top">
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

const METHOD = sections(methodDoc)
const LIMITS = sections(limitsDoc)

// docs/LIMITS.md orders its sections by how much they threaten the claim. Each gets a
// plain headline and a grade in that order; the document's own heading sits beneath.
const LIMIT_PLAIN: { head: string; grade: string; high?: boolean }[] = [
  { head: "Hospital data goes stale, and that's our biggest risk", grade: 'High risk', high: true },
  { head: 'The time lost at the wrong hospital is estimated, not measured', grade: 'High risk', high: true },
  { head: 'Some stretches of highway are too far from any trauma centre', grade: 'High risk', high: true },
  { head: 'The injury is judged from a phone call, not diagnosed', grade: 'Medium risk' },
  { head: 'Some real-world factors are left out of the model', grade: 'Medium risk' },
  { head: 'The hospital data in this demo is illustrative, not checked', grade: 'Medium risk' },
  { head: 'Putting it into service has risks we have not solved', grade: 'Unsolved' },
  { head: 'What would prove us wrong', grade: 'How to test us' },
]

/** One accordion row, closed by default. */
function Row({ title, sub, chip, children }: { title: ReactNode; sub?: ReactNode; chip?: ReactNode; children: ReactNode }) {
  return (
    <details className="group border-b border-rule">
      <summary className="flex cursor-pointer list-none items-start gap-3 py-3.5 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="mt-0.5 w-4 text-ink-2 transition-transform group-open:rotate-90">▸</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold leading-snug">{title}</span>
          {sub && <span className="mt-0.5 block text-[13px] text-ink-2">{sub}</span>}
        </span>
        {chip}
      </summary>
      <div className="max-w-[80ch] pb-6 pl-7">{children}</div>
    </details>
  )
}

/** The constants section: its prose, with the first table replaced by the live, sortable one. */
function ConstantsBody({ body, c }: { body: string; c: Constants | undefined }) {
  const lines = body.split('\n')
  const start = lines.findIndex((l) => l.startsWith('|'))
  if (start < 0 || !c) return <Markdown source={body} />
  let end = start
  while (end < lines.length && lines[end].startsWith('|')) end++
  return <>
    <Markdown source={lines.slice(0, start).join('\n')} />
    <ConstantsTable c={c} />
    <Markdown source={lines.slice(end).join('\n')} />
  </>
}

export function MethodScreen() {
  const constants = useConstants()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'limits' ? 'limits' : 'method'
  return (
    <div className="p-4 md:p-6">
      <ScreenTitle sub="The model, every constant, and where it fails. Every word of docs/METHOD.md and docs/LIMITS.md, one row at a time.">
        Method and limits
      </ScreenTitle>
      <Tabs id="method-tabs" label="Method and limits" value={tab}
        onChange={(v) => setParams(v === 'limits' ? { tab: v } : {}, { replace: true })}
        tabs={[{ id: 'method', label: 'How it works' }, { id: 'limits', label: 'Where it fails' }]} />
      <div role="tabpanel" id="method-tabs-panel" aria-labelledby={`method-tabs-${tab}`} className="max-w-[960px] pt-6">
        <Missing error={constants.error} />
        {tab === 'method' ? <>
          <div className="mb-4 flex items-start"><div className="max-w-[80ch]"><Markdown source={METHOD.intro} /></div><HelpTip k="method" /></div>
          <div className="border-t border-rule">
            {METHOD.items.map((it) => (
              <Row key={it.title} title={inline(it.title)}>
                {it.title === 'Constants' ? <ConstantsBody body={it.body} c={constants.data} /> : <Markdown source={it.body} />}
              </Row>
            ))}
          </div>
        </> : <>
          <div className="mb-4 flex items-start"><div className="max-w-[80ch]"><Markdown source={LIMITS.intro} /></div><HelpTip k="limits" /></div>
          <div className="border-t border-rule">
            {LIMITS.items.map((it, n) => {
              const plain = LIMIT_PLAIN[n]
              return (
                <Row key={it.title} title={plain?.head ?? inline(it.title)} sub={plain && inline(it.title)}
                  chip={plain && <Chip solid={plain.high}>{plain.grade}</Chip>}>
                  <Markdown source={it.body} />
                </Row>
              )
            })}
          </div>
        </>}
      </div>
    </div>
  )
}
