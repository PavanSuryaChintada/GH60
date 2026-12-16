import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Fragment, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, useOffline } from '../api/client'
import { useCorridor, useCoverage, useFacilities, useFacility, useProfiles } from '../api/hooks'
import type { Capability, CapabilityPatch, Coverage, Facility, PatchResult } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { Staleness } from '../components/Staleness'
import { Icon } from '../components/Icons'
import { Chip, Label, Missing, Num, ScreenTitle, Section, Tabs, useWidth } from '../components/ui'
import { svg } from '../lib/colors'
import { capabilityLabel, count, hour, km, minutes, share } from '../lib/format'

type Cond = 'clear' | 'rain'

// CT what-ifs at the two facilities coverage rests on (docs/LIMITS.md §3). Inputs,
// not figures; must match WHAT_IFS in tools/build_console_snapshot.py so they render
// offline. One at a time: the claim is about single points of failure.
const WHAT_IFS = ['mims-nlm:ct', 'rims-skl:ct']

const TIER: Record<string, string> = {
  govt_medical_college: 'Govt medical college',
  private_medical_college: 'Private medical college',
  private_tertiary: 'Private tertiary',
  district_hq: 'District HQ hospital',
  area_hospital: 'Area hospital',
  esi: 'ESI hospital',
  chc: 'CHC',
  phc: 'PHC',
}

export function CorridorScreen() {
  const [params, setParams] = useSearchParams()
  const cond: Cond = params.get('condition') === 'clear' ? 'clear' : 'rain'
  const active = WHAT_IFS.find((w) => w === params.get('whatif'))
  // every control keeps the others' state in the URL, so a view can be linked
  const set = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)))
    setParams(p, { replace: true })
  }
  const setView = (c: Cond, w?: string) => set({ condition: c, whatif: w })
  const tab: 'facilities' | 'profile' = params.get('view') === 'profile' ? 'profile' : 'facilities'
  const seeded = { clear: useCoverage('clear'), rain: useCoverage('rain') }
  const down = { clear: useCoverage('clear', active), rain: useCoverage('rain', active) }
  const { clear, rain } = active ? down : seeded
  const facilities = useFacilities()
  const corridor = useCorridor()
  const profiles = useProfiles()
  const [editing, setEditing] = useState<string | null>(null)
  const sel = cond === 'rain' ? rain.data : clear.data
  const facs = [...(facilities.data?.facilities ?? [])].sort((a, b) => a.corridor_km - b.corridor_km)
  const length = corridor.data?.length_km ?? 0
  const nameOf = (w: string) => facs.find((f) => f.id === w.split(':')[0])?.name ?? w.split(':')[0]

  return (
    <div className="print-page p-4 md:p-6">
      <ScreenTitle sub={sel && <>
        Time to definitive care from every kilometre of {corridor.data?.name ?? 'the corridor'}, best facility under any routing.
        Injury: {profiles.data?.[sel.profile]?.label ?? sel.profile}, call at <span className="num">{hour(sel.hour)}</span>.
      </>}>
        Corridor coverage
      </ScreenTitle>

      {sel && <Finding coverage={sel} what={active && nameOf(active)} />}
      <Missing error={clear.error ?? rain.error} />

      {sel && corridor.data && (
        <Section title={<>The corridor, {cond}{active ? ', what-if' : ''}</>} help="corridorBand" data-tour="corridor-band" className="mt-6">
          <Band coverage={sel} facilities={facs} length={length} />
          <Legend />
          {active && <WhatIfStatement whatIf={active} name={nameOf(active)} seeded={{ clear: seeded.clear.data, rain: seeded.rain.data }} down={{ clear: down.clear.data, rain: down.rain.data }} />}
        </Section>
      )}

      <div className="mt-6 flex flex-wrap items-start gap-x-12 gap-y-5">
        <div>
          <div className="label mb-1.5">Weather</div>
          <div className="flex items-center">
            <div role="group" aria-label="Condition" className="inline-flex border border-rule-strong">
              {(['clear', 'rain'] as const).map((c) => (
                <button key={c} type="button" aria-pressed={cond === c}
                  onClick={() => setView(c, active)}
                  className={`label inline-flex items-center gap-1.5 px-4 py-2 ${cond === c ? 'bg-ink !text-paper' : 'bg-paper !text-ink-2 hover:bg-surface-2'}`}>
                  {c === 'rain' && <Icon name="drop" size={14} />}{c}
                </button>
              ))}
            </div>
            <HelpTip k="condition" />
          </div>
        </div>
        <div>
          <div className="label mb-1.5 flex items-center">What if a CT scanner breaks<HelpTip k="whatIf" /></div>
          {/* one at a time: the claim is about single points of failure */}
          <ul role="group" aria-label="What-if: CT out of service at" data-tour="what-if" className="space-y-1.5">
            {WHAT_IFS.map((w) => {
              const out = active === w
              return (
                <li key={w} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button type="button" aria-pressed={out} onClick={() => setView(cond, out ? undefined : w)}
                    className="group inline-flex items-center gap-2.5 py-1 text-left text-[14px]">
                    <span aria-hidden className={`relative inline-block h-5 w-9 shrink-0 border ${out ? 'border-outside bg-outside' : 'border-within bg-within'}`}>
                      <span className={`absolute top-[2px] h-3.5 w-3.5 bg-paper ${out ? 'left-[2px]' : 'right-[2px]'}`} />
                    </span>
                    <span className="group-hover:underline group-hover:underline-offset-2">{nameOf(w)}</span>
                  </button>
                  <Chip tone={out ? 'outside' : 'within'} solid={!out}>CT {out ? 'out of service' : 'in service'}</Chip>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <div className="mt-10">
        <Tabs id="corridor-tabs" label="Corridor detail" value={tab} onChange={(v) => set({ view: v === 'profile' ? v : undefined })}
          tabs={[{ id: 'facilities', label: 'Hospitals and their capability' }, { id: 'profile', label: 'Minutes from every kilometre' }]} />
        <div role="tabpanel" id="corridor-tabs-panel" aria-labelledby={`corridor-tabs-${tab}`} className="pt-4">
          {tab === 'facilities' ? (
            <div data-tour="capability">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <p className="max-w-[96ch] text-[13px] text-ink-2">
                  <span className="font-medium text-ink">Capability is a parameter.</span><HelpTip k="capabilityControl" />{' '}
                  Choose <span className="text-ink">Change</span> on a facility to switch a capability off or on. Every incident on the
                  corridor is re-decided against the new values, and the change is written to the audit trail.
                </p>
                <ResetButton />
              </div>
              <FacilityTable facilities={facs} editing={editing} onEdit={setEditing}
                drawer={(f) => <CapabilityControl key={f.id} facility={f} facilities={facs} />} />
            </div>
          ) : clear.data && rain.data && (
            <div className="flex items-start"><CoverageChart clear={clear.data} rain={rain.data} selected={cond} length={length} /><HelpTip k="coverageProfile" /></div>
          )}
        </div>
      </div>
    </div>
  )
}

// -------------------------------------------------------------------- band

function Band({ coverage, facilities, length }: { coverage: Coverage; facilities: Facility[]; length: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const W = w || 800
  const m = CHART_X // same margins as the coverage chart below, so a km sits at the same x in both
  const x = (k: number) => m.l + (k / length) * (W - m.l - m.r)
  const y = 28
  const span = coverage.uncovered_span
  return (
    <div ref={ref}>
      <svg width="100%" viewBox={`0 0 ${W} ${span ? 104 : 64}`} role="img" className="block h-auto"
        aria-label={`Corridor 0 to ${km(length)} km, ${coverage.condition}: ${count(coverage.uncovered_km)} km without definitive care inside the golden hour`}>
        {coverage.profile_rows.slice(0, -1).map((r) => (
          <line key={r.km} x1={x(r.km)} x2={x(r.km + 1)} y1={y} y2={y}
            stroke={svg(r.within_60 ? 'ink-3' : 'outside')} strokeWidth={r.within_60 ? 3 : 5} />
        ))}
        {facilities.map((f) => {
          const out = coverage.disabled?.split(':')[0] === f.id
          return (
            <rect key={f.id} x={x(f.corridor_km) - 4} y={y - 14} width={8} height={8}
              fill={svg('paper')} stroke={svg(out ? 'outside' : 'ink')} strokeWidth={out ? 2 : 1}>
              <title>{`${f.name}, km ${km(f.corridor_km)}${out ? `, ${capabilityLabel(coverage.disabled!.split(':')[1])} out of service` : ''}`}</title>
            </rect>
          )
        })}
        {Array.from({ length: Math.floor(length / 10) + 1 }, (_, i) => i * 10).map((k) => (
          <g key={k}>
            <line x1={x(k)} x2={x(k)} y1={y + 4} y2={y + 8} stroke={svg('ink-3')} />
            <text x={x(k)} y={y + 20} textAnchor="middle" className="num fill-ink-2 text-[10px]">{k}</text>
          </g>
        ))}
        {span && (
          <g>
            <path d={`M${x(span[0])} ${y + 30} v6 H${x(span[1])} v-6`} fill="none" stroke={svg('outside')} strokeWidth={1} />
            <text x={(x(span[0]) + x(span[1])) / 2} y={y + 52} textAnchor="middle" className="label fill-outside">
              No definitive care within {minutes(coverage.golden_hour_min).replace(/\.0$/, '')} min — km {span[0]}–{span[1]}, {count(coverage.uncovered_km)} km
            </text>
            {coverage.uncovered_runs.length > 1 && (
              <text x={(x(span[0]) + x(span[1])) / 2} y={y + 66} textAnchor="middle" className="fill-ink-2 text-[11px]">
                in {count(coverage.uncovered_runs.length)} stretches: {coverage.uncovered_runs.map(([a, b]) => `km ${a}–${b}`).join(' and ')}
              </text>
            )}
          </g>
        )}
      </svg>
    </div>
  )
}

/** The finding in one sentence, with the uncovered kilometres large, so it reads
 *  before the chart does. Every figure is from the API. */
function Finding({ coverage, what }: { coverage: Coverage; what: string | undefined | false }) {
  const none = coverage.uncovered_km === 0
  const weather = coverage.condition === 'rain' ? 'In rain' : 'In clear weather'
  const runs = coverage.uncovered_runs.map(([a, b]) => `km ${a}–${b}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')
  return (
    <div className={`flex flex-wrap items-start gap-x-6 gap-y-2 border-l-4 py-1 pl-4 md:pl-5 ${none ? 'border-within' : 'border-outside'}`}>
      <Num value={count(coverage.uncovered_km)} unit="km" className={`text-[48px] font-medium leading-none ${none ? 'text-within' : 'text-outside'}`} />
      <p className="max-w-[64ch] text-[18px] leading-snug md:text-[20px]">
        {none
          ? <>{weather}, every kilometre of the corridor has a hospital that can treat this injury in time{what ? `, even with the CT at ${what} out of service` : ''}.</>
          : <>{weather}{what ? `, while the CT at ${what} is out of service` : ''}, this much of the corridor ({runs}) has no hospital that can treat this injury in time.{' '}
              <span className="text-ink-2">Routing cannot close this gap; a facility can.</span></>}
      </p>
    </div>
  )
}

function Legend() {
  const item = 'flex items-center gap-2'
  return (
    <ul className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-ink-2">
      <li className={item}><span aria-hidden className="h-[5px] w-6 bg-outside" />No definitive care inside the golden hour</li>
      <li className={item}><span aria-hidden className="h-[3px] w-6 bg-ink-3" />Covered</li>
      <li className={item}><span aria-hidden className="h-2 w-2 border border-ink bg-paper" />Facility</li>
      <li className={item}><span aria-hidden className="h-2 w-2 border-2 border-outside bg-paper" />Capability switched off</li>
    </ul>
  )
}

type Pair = { clear?: Coverage; rain?: Coverage }

/** Seeded against what-if, both conditions. Every figure is from the API. */
function WhatIfStatement({ whatIf, name, seeded, down }: { whatIf: string; name: string; seeded: Pair; down: Pair }) {
  if (!seeded.clear || !seeded.rain || !down.clear || !down.rain) return null
  const g = minutes(down.rain.golden_hour_min).replace(/\.0$/, '')
  const runs = (c: Coverage) => c.uncovered_runs.map(([a, b]) => `km ${a}–${b}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')
  return (
    <div className="mt-1 max-w-[96ch] text-[13px]">
      <p>
        With the {capabilityLabel(whatIf.split(':')[1])} at {name} out of service,{' '}
        <span className="num">{count(down.rain.uncovered_km)}</span> km of the corridor has no definitive care within {g} min
        in rain ({runs(down.rain)}), against <span className="num">{count(seeded.rain.uncovered_km)}</span> km with it ({runs(seeded.rain)}).
        In clear weather, <span className="num">{count(down.clear.uncovered_km)}</span> km{down.clear.uncovered_km ? ` (${runs(down.clear)})` : ''},
        against <span className="num">{count(seeded.clear.uncovered_km)}</span>.
      </p>
      <p className="mt-1 text-ink-2">Coverage on this corridor rests on single facilities. A what-if: stored capability values are unchanged.</p>
    </div>
  )
}

// -------------------------------------------------------------------- chart

const CHART_X = { l: 40, r: 48 }

function CoverageChart({ clear, rain, selected, length }: { clear: Coverage; rain: Coverage; selected: Cond; length: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const W = w || 800
  const H = 208
  const m = { ...CHART_X, t: 12, b: 28 }
  const g = rain.golden_hour_min
  const all = [...clear.profile_rows, ...rain.profile_rows].map((r) => r.min_to_definitive)
  const ymax = Math.ceil(Math.max(g, ...all) / 20) * 20
  const x = (k: number) => m.l + (k / length) * (W - m.l - m.r)
  const y = (v: number) => m.t + (1 - v / ymax) * (H - m.t - m.b)
  const step = (rows: Coverage['profile_rows']) =>
    rows.map((r, i) => `${i ? `H${x(r.km)}V${y(r.min_to_definitive)}` : `M${x(r.km)} ${y(r.min_to_definitive)}`}`).join('') +
    `H${x(rows[rows.length - 1].km + 1 > length ? length : rows[rows.length - 1].km + 1)}`
  const last = (rows: Coverage['profile_rows']) => rows[rows.length - 1]

  return (
    <div ref={ref} className="relative">
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" className="block h-auto"
        aria-label={`Minutes to definitive care by km, clear and rain. ${count(rain.uncovered_km)} km outside the golden hour in rain, ${count(clear.uncovered_km)} in clear.`}>
        {/* rain beyond the golden hour: 12% wash, only above the rule */}
        {rain.profile_rows.filter((r) => r.min_to_definitive > g).map((r) => (
          <rect key={r.km} x={x(r.km)} width={x(Math.min(r.km + 1, length)) - x(r.km)}
            y={y(r.min_to_definitive)} height={y(g) - y(r.min_to_definitive)} fill={svg('outside')} fillOpacity={0.12} />
        ))}
        <line x1={m.l} x2={W - m.r} y1={y(g)} y2={y(g)} stroke={svg('outside')} strokeWidth={1} />
        <text x={m.l - 6} y={y(g) + 3} textAnchor="end" className="num fill-outside text-[10px]">{minutes(g).replace(/\.0$/, '')}</text>
        <text x={m.l - 6} y={y(0) + 3} textAnchor="end" className="num fill-ink-2 text-[10px]">0</text>
        <text x={m.l - 6} y={y(ymax) + 8} textAnchor="end" className="num fill-ink-2 text-[10px]">{ymax}</text>
        <line x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} stroke={svg('rule-strong')} />
        {Array.from({ length: Math.floor(length / 10) + 1 }, (_, i) => i * 10).map((k) => (
          <text key={k} x={x(k)} y={H - 12} textAnchor="middle" className="num fill-ink-2 text-[10px]">{k}</text>
        ))}
        <path d={step(clear.profile_rows)} fill="none" stroke={svg('ink-3')} strokeWidth={selected === 'clear' ? 2 : 1.5} />
        <path d={step(rain.profile_rows)} fill="none" stroke={svg('outside')} strokeWidth={selected === 'rain' ? 2 : 1.5} />
        <text x={W - m.r + 4} y={y(last(clear.profile_rows).min_to_definitive) + 3} className="fill-ink-2 text-[11px]">clear</text>
        <text x={W - m.r + 4} y={y(last(rain.profile_rows).min_to_definitive) + 3} className="fill-outside text-[11px]">rain</text>
        {rain.uncovered_span && (
          <path d={`M${x(rain.uncovered_span[0])} ${y(0) + 2} v4 H${x(rain.uncovered_span[1])} v-4`} fill="none" stroke={svg('outside')} />
        )}
      </svg>
      <p className="flex justify-between text-[10px] text-ink-2">
        <span>x: corridor km · y: minutes to definitive care</span>
        <span className="num">n = {count(rain.profile_rows.length)} km points</span>
      </p>
    </div>
  )
}

// -------------------------------------------------------------------- facilities

const CAPS: { key: keyof Capability; abbr: string; name: string }[] = [
  { key: 'ct', abbr: 'CT', name: 'CT' },
  { key: 'neurosurgery', abbr: 'NS', name: 'Neurosurgery' },
  { key: 'general_surgery', abbr: 'GS', name: 'General surgery' },
  { key: 'orthopaedics', abbr: 'OR', name: 'Orthopaedics' },
  { key: 'blood_bank', abbr: 'BB', name: 'Blood bank' },
  { key: 'burns', abbr: 'BU', name: 'Burns' },
]

/** Filled square: present. Hollow: absent. Shape carries it in greyscale. */
function Has({ cap, k, name }: { cap: Capability; k: keyof Capability; name: string }) {
  const has = cap[k] === true
  const hours = k === 'ct' && has && cap.ct_hours && cap.ct_hours !== '24x7' ? cap.ct_hours : ''
  const text = `${name}: ${has ? 'yes' : 'no'}${hours ? ` ${hours}` : ''}`
  return (
    <span role="img" aria-label={text} title={text} className="inline-flex items-center gap-1">
      <span className={`block h-2 w-2 border ${has ? 'border-within bg-within' : 'border-ink-3 bg-paper'}`} />
      {hours && <span className="num text-[11px] text-ink-2">{hours}</span>}
    </span>
  )
}

const TH = 'label px-2 py-1'
const TD = 'px-2 py-1'

function FacilityTable({ facilities, editing, onEdit, drawer }:
  { facilities: Facility[]; editing: string | null; onEdit: (id: string | null) => void; drawer: (f: Facility) => ReactNode }) {
  const cols = 7 + CAPS.length
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-[13px]">
        <thead>
          <tr className="bg-surface-2 text-left">
            <th scope="col" className={`${TH} text-right`}>km</th>
            <th scope="col" className={TH}>Facility</th>
            <th scope="col" className={TH}>Tier</th>
            {CAPS.map((c) => (
              <th key={c.key} scope="col" title={c.name} className={`${TH} w-9`}>
                <span aria-hidden>{c.abbr}</span><span className="sr-only">{c.name}</span>
              </th>
            ))}
            <th scope="col" title="Ventilated ICU beds" className={`${TH} text-right`}>
              <span aria-hidden>ICU</span><span className="sr-only">Ventilated ICU beds</span>
            </th>
            <th scope="col" className={`${TH} text-right`}>Occupancy</th>
            <th scope="col" className={TH}>Verified</th>
            <th scope="col"><span className="sr-only">Change</span></th>
          </tr>
        </thead>
        <tbody>
          {facilities.map((f) => {
            const open = editing === f.id
            return (
              <Fragment key={f.id}>
                <tr className={`border-b border-rule ${open ? 'bg-surface-2' : ''}`}>
                  <td className={`num ${TD} text-right`}>{km(f.corridor_km)}</td>
                  <td className={TD}>{f.name}</td>
                  <td className={`${TD} text-[12px] text-ink-2`}>{TIER[f.tier] ?? f.tier}</td>
                  {CAPS.map((c) => <td key={c.key} className={TD}><Has cap={f.capability} k={c.key} name={c.name} /></td>)}
                  <td className={`num ${TD} text-right`}>{count(f.capability.icu_ventilated)}</td>
                  <td className={`num ${TD} text-right`}>{share(f.occupancy)}<span className="unit">%</span></td>
                  <td className={TD}><Staleness days={f.provenance.verified_days_ago} freshness={f.freshness} /></td>
                  <td className={`${TD} text-right`}>
                    <button type="button" onClick={() => onEdit(open ? null : f.id)} aria-pressed={open} aria-expanded={open}
                      className="screen-only whitespace-nowrap text-[12px] underline underline-offset-2">Change</button>
                  </td>
                </tr>
                {open && (
                  <tr className="border-b border-rule-strong bg-surface-2">
                    <td colSpan={cols} className="px-2 pb-4 pt-2">{drawer(f)}</td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// -------------------------------------------------------------------- capability control

function ResetButton() {
  const qc = useQueryClient()
  const offline = useOffline()
  const reset = useMutation({ mutationFn: api.reset, onSuccess: () => qc.invalidateQueries() })
  return (
    <span className="screen-only inline-flex items-center gap-3">
      <button type="button" disabled={offline || reset.isPending} onClick={() => reset.mutate()}
        className="label border border-ink bg-paper px-2 py-0.5 !text-ink rounded hover:bg-surface-2 disabled:opacity-50">
        Restore seeded values
      </button>
      {reset.isSuccess && <span className="text-[12px] text-ink-2">Seeded capability values restored.</span>}
      {reset.error && <span role="alert" className="text-[12px] text-outside">{reset.error.message}</span>}
    </span>
  )
}

const BOOLS: (keyof Capability)[] = ['ct', 'neurosurgery', 'general_surgery', 'orthopaedics', 'blood_bank', 'burns']
const NAMES: Record<string, string> = { ct: 'CT scanner', neurosurgery: 'Neurosurgery', general_surgery: 'General surgery', orthopaedics: 'Orthopaedics', blood_bank: 'Blood bank', burns: 'Burns unit' }

function CapabilityControl({ facility, facilities }: { facility: Facility; facilities: Facility[] }) {
  const qc = useQueryClient()
  const offline = useOffline()
  const detail = useFacility(facility.id)
  const [draft, setDraft] = useState<Capability & { occupancy: number }>({ ...facility.capability, occupancy: facility.occupancy })
  const [reason, setReason] = useState('')
  const [result, setResult] = useState<PatchResult | null>(null)
  const patch = useMutation({
    mutationFn: (p: CapabilityPatch) => api.patchCapability(facility.id, p),
    onSuccess: (r) => { setResult(r); qc.invalidateQueries() },
  })
  const nameOf = (id: string) => facilities.find((f) => f.id === id)?.name ?? id

  const changes: CapabilityPatch = {}
  for (const k of BOOLS) if (draft[k] !== facility.capability[k]) (changes as Record<string, unknown>)[k] = draft[k]
  if ((draft.ct_hours ?? '') !== (facility.capability.ct_hours ?? '') && draft.ct_hours) changes.ct_hours = draft.ct_hours
  if (draft.icu_ventilated !== facility.capability.icu_ventilated) changes.icu_ventilated = draft.icu_ventilated
  if (draft.occupancy !== facility.occupancy) changes.occupancy = draft.occupancy
  const dirty = Object.keys(changes).length > 0

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (dirty) patch.mutate({ ...changes, reason: reason || undefined, changed_by: 'console' })
  }
  const input = 'border border-rule-strong bg-paper px-2 py-1 text-[13px] rounded'

  return (
    <form onSubmit={submit} aria-label={`Capability of ${facility.name}`}>
      <Label as="h3">Change capability</Label>
      <fieldset disabled={offline || patch.isPending} className="mt-2 space-y-2 text-[13px]">
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {BOOLS.map((k) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" checked={draft[k] as boolean} onChange={(e) => setDraft({ ...draft, [k]: e.target.checked })} />
              {NAMES[k]}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <label className="flex items-center gap-2">CT hours (24x7 or HH:MM-HH:MM)
            <input className={`num w-32 ${input}`} value={draft.ct_hours ?? ''} onChange={(e) => setDraft({ ...draft, ct_hours: e.target.value })} />
          </label>
          <label className="flex items-center gap-2">Ventilated ICU beds
            <input className={`num w-20 ${input}`} type="number" min={0} max={500} value={draft.icu_ventilated}
              onChange={(e) => setDraft({ ...draft, icu_ventilated: Number(e.target.value) })} />
          </label>
          <label className="flex items-center gap-2">Occupancy (0 to 1)
            <input className={`num w-20 ${input}`} type="number" min={0} max={1} step={0.01} value={draft.occupancy}
              onChange={(e) => setDraft({ ...draft, occupancy: Number(e.target.value) })} />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex min-w-[320px] flex-1 items-center gap-2">Reason, for the audit trail
            <input className={`${input} flex-1`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="scanner awaiting a part" />
          </label>
          <button type="submit" disabled={!dirty}
            className="label border border-ink bg-paper px-3 py-1.5 !text-ink rounded hover:bg-surface disabled:opacity-50">
            Apply and re-decide the corridor
          </button>
        </div>
      </fieldset>

      {offline && <p className="mt-2 text-[12px] text-ink-2">Capability changes need the live API. Offline, the console serves committed fixtures.</p>}
      {patch.error && <p role="alert" className="mt-2 text-[12px] text-outside">{patch.error.message}</p>}

      {result && (
        <div role="status" className="mt-3 border-t border-rule pt-2">
          <p className="text-[15px]"><span className="num text-[20px] font-medium">{count(result.incidents_rerouted)}</span> incidents rerouted</p>
          {result.moved.length > 0 && (
            <ul className="mt-1 max-h-48 columns-1 overflow-auto text-[12px] md:columns-2">
              {result.moved.map((mv) => (
                <li key={mv.incident_id} className="break-inside-avoid border-b border-rule py-0.5">
                  <span className="num">{mv.incident_id}</span> {nameOf(mv.from)} <span aria-label="to">→</span> {nameOf(mv.to)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {detail.data && detail.data.changes.length > 0 && (
        <div className="mt-3 border-t border-rule pt-2">
          <Label as="h3" className="mb-1">Audit trail</Label>
          <ul className="text-[12px] text-ink-2">
            {detail.data.changes.map((ch, i) => (
              <li key={i} className="border-b border-rule py-0.5">
                <span className="num">{ch.changed_at}</span> {ch.field}: <span className="num">{ch.old_value ?? '—'}</span> → <span className="num">{ch.new_value ?? '—'}</span>
                {' '}by {ch.changed_by}{ch.reason ? `, ${ch.reason}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  )
}
