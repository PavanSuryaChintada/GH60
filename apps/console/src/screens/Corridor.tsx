import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, useOffline } from '../api/client'
import { useCorridor, useCoverage, useFacilities, useFacility, useProfiles } from '../api/hooks'
import type { Capability, CapabilityPatch, Coverage, Facility, PatchResult } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { Staleness } from '../components/Staleness'
import { Label, Missing, Panel, ScreenTitle, useWidth } from '../components/ui'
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
  const setView = (c: Cond, w?: string) => setParams(w ? { condition: c, whatif: w } : { condition: c }, { replace: true })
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
    <div className="print-page p-6">
      <ScreenTitle sub={sel && <>
        Time to definitive care from every kilometre of {corridor.data?.name ?? 'the corridor'}, best facility under any routing.
        Injury: {profiles.data?.[sel.profile]?.label ?? sel.profile}, call at <span className="num">{hour(sel.hour)}</span>.
      </>}>
        Corridor coverage
      </ScreenTitle>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center">
          <div role="group" aria-label="Condition" className="inline-flex border border-rule-strong">
            {(['clear', 'rain'] as const).map((c) => (
              <button key={c} type="button" aria-pressed={cond === c}
                onClick={() => setView(c, active)}
                className={`label px-4 py-1.5 ${cond === c ? 'bg-ink !text-paper' : 'bg-paper !text-ink-2 hover:bg-surface-2'}`}>
                {c}
              </button>
            ))}
          </div>
          <HelpTip k="condition" />
        </div>
        <div className="flex items-center">
          <div role="group" aria-label="What-if: CT out of service at" data-tour="what-if" className="inline-flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-ink-2">CT out of service at</span>
            <span className="inline-flex border border-rule-strong">
              {[undefined, ...WHAT_IFS].map((w) => (
                <button key={w ?? 'none'} type="button" aria-pressed={active === w}
                  onClick={() => setView(cond, w)}
                  className={`px-3 py-1.5 text-[12px] ${active === w ? 'bg-ink text-paper' : 'bg-paper text-ink-2 hover:bg-surface-2'}`}>
                  {w ? nameOf(w) : 'None'}
                </button>
              ))}
            </span>
          </div>
          <HelpTip k="whatIf" />
        </div>
        <ResetButton />
      </div>

      <Missing error={clear.error ?? rain.error} />

      {sel && corridor.data && (
        <Panel className="border border-rule" data-tour="corridor-band">
          <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">The corridor, {cond}{active ? ', what-if' : ''}</Label><HelpTip k="corridorBand" /></div>
          <Band coverage={sel} facilities={facs} length={length} />
          {active
            ? <WhatIfStatement whatIf={active} name={nameOf(active)} seeded={{ clear: seeded.clear.data, rain: seeded.rain.data }} down={{ clear: down.clear.data, rain: down.rain.data }} />
            : <GapStatement coverage={sel} />}
        </Panel>
      )}

      {clear.data && rain.data && (
        <Panel className="mt-px border border-rule">
          <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">Coverage profile</Label><HelpTip k="coverageProfile" /></div>
          <CoverageChart clear={clear.data} rain={rain.data} selected={cond} length={length} />
        </Panel>
      )}

      <div className="mt-6 grid gap-px bg-rule xl:grid-cols-[minmax(0,1fr)_400px]" data-tour="capability">
        <Panel>
          <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">Facilities</Label><HelpTip k="facilities" /></div>
          <FacilityTable facilities={facs} editing={editing} onEdit={setEditing} />
        </Panel>
        <Panel>
          <CapabilityControl key={editing ?? 'none'} facility={facs.find((f) => f.id === editing) ?? null} facilities={facs} />
        </Panel>
      </div>
    </div>
  )
}

// -------------------------------------------------------------------- band

function Band({ coverage, facilities, length }: { coverage: Coverage; facilities: Facility[]; length: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const W = w || 800
  const pad = 16
  const x = (k: number) => pad + (k / length) * (W - 2 * pad)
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
            <text x={x(k)} y={y + 20} textAnchor="middle" className="num fill-ink-3 text-[10px]">{k}</text>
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

function GapStatement({ coverage }: { coverage: Coverage }) {
  if (!coverage.uncovered_span) {
    return <p className="mt-2 text-[13px]">Every kilometre is within the golden hour of definitive care in {coverage.condition} conditions.</p>
  }
  return <p className="mt-2 text-[13px]">Routing cannot close this gap; a facility can.</p>
}

type Pair = { clear?: Coverage; rain?: Coverage }

/** Seeded against what-if, both conditions. Every figure is from the API. */
function WhatIfStatement({ whatIf, name, seeded, down }: { whatIf: string; name: string; seeded: Pair; down: Pair }) {
  if (!seeded.clear || !seeded.rain || !down.clear || !down.rain) return null
  const g = minutes(down.rain.golden_hour_min).replace(/\.0$/, '')
  const runs = (c: Coverage) => c.uncovered_runs.map(([a, b]) => `km ${a}–${b}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')
  return (
    <div className="mt-2 max-w-[760px] text-[13px]">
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

function CoverageChart({ clear, rain, selected, length }: { clear: Coverage; rain: Coverage; selected: Cond; length: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const W = w || 800
  const H = 240
  const m = { l: 40, r: 48, t: 12, b: 28 }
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
        <text x={m.l - 6} y={y(0) + 3} textAnchor="end" className="num fill-ink-3 text-[10px]">0</text>
        <text x={m.l - 6} y={y(ymax) + 8} textAnchor="end" className="num fill-ink-3 text-[10px]">{ymax}</text>
        <line x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} stroke={svg('rule-strong')} />
        {Array.from({ length: Math.floor(length / 10) + 1 }, (_, i) => i * 10).map((k) => (
          <text key={k} x={x(k)} y={H - 12} textAnchor="middle" className="num fill-ink-3 text-[10px]">{k}</text>
        ))}
        <path d={step(clear.profile_rows)} fill="none" stroke={svg('ink-3')} strokeWidth={selected === 'clear' ? 2 : 1.5} />
        <path d={step(rain.profile_rows)} fill="none" stroke={svg('outside')} strokeWidth={selected === 'rain' ? 2 : 1.5} />
        <text x={W - m.r + 4} y={y(last(clear.profile_rows).min_to_definitive) + 3} className="fill-ink-2 text-[11px]">clear</text>
        <text x={W - m.r + 4} y={y(last(rain.profile_rows).min_to_definitive) + 3} className="fill-outside text-[11px]">rain</text>
        {rain.uncovered_span && (
          <path d={`M${x(rain.uncovered_span[0])} ${y(0) + 2} v4 H${x(rain.uncovered_span[1])} v-4`} fill="none" stroke={svg('outside')} />
        )}
      </svg>
      <p className="flex justify-between text-[10px] text-ink-3">
        <span>x: corridor km · y: minutes to definitive care</span>
        <span className="num">n = {count(rain.profile_rows.length)} km points</span>
      </p>
    </div>
  )
}

// -------------------------------------------------------------------- facilities

const CHIPS: { key: keyof Capability; abbr: string; name: string }[] = [
  { key: 'ct', abbr: 'CT', name: 'CT' },
  { key: 'neurosurgery', abbr: 'NS', name: 'Neurosurgery' },
  { key: 'general_surgery', abbr: 'GS', name: 'General surgery' },
  { key: 'orthopaedics', abbr: 'OR', name: 'Orthopaedics' },
  { key: 'blood_bank', abbr: 'BB', name: 'Blood bank' },
  { key: 'burns', abbr: 'BU', name: 'Burns' },
]

function CapabilityRow({ cap }: { cap: Capability }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-0.5">
      {CHIPS.map(({ key, abbr, name }) => {
        const has = cap[key] === true
        const hours = key === 'ct' && has && cap.ct_hours && cap.ct_hours !== '24x7' ? ` ${cap.ct_hours}` : ''
        return (
          <span key={key} title={`${name}: ${has ? 'yes' : 'no'}${hours}`}
            className={`border px-1 text-[10px] leading-4 ${has ? 'border-within text-within' : 'border-rule text-ink-3 line-through'}`}>
            {abbr}<span className="num">{hours}</span>
          </span>
        )
      })}
      <span title="Ventilated ICU beds" className="num border border-rule-strong px-1 text-[10px] leading-4 text-ink-2">
        ICU {count(cap.icu_ventilated)}
      </span>
    </span>
  )
}

function FacilityTable({ facilities, editing, onEdit }:
  { facilities: Facility[]; editing: string | null; onEdit: (id: string) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-[13px]">
        <thead>
          <tr className="bg-surface-2 text-left">
            <th scope="col" className="label px-2 py-1 text-right">km</th>
            <th scope="col" className="label px-2 py-1">Facility</th>
            <th scope="col" className="label px-2 py-1">Capability</th>
            <th scope="col" className="label px-2 py-1 text-right">Occupancy</th>
            <th scope="col" className="label px-2 py-1">Verified</th>
            <th scope="col"><span className="sr-only">Edit</span></th>
          </tr>
        </thead>
        <tbody>
          {facilities.map((f) => (
            <tr key={f.id} className={`border-b border-rule ${editing === f.id ? 'bg-surface-2' : ''}`}>
              <td className="num px-2 py-1.5 text-right">{km(f.corridor_km)}</td>
              <td className="px-2 py-1.5">
                <div>{f.name}</div>
                <div className="text-[11px] text-ink-3">{TIER[f.tier] ?? f.tier}</div>
              </td>
              <td className="px-2 py-1.5"><CapabilityRow cap={f.capability} /></td>
              <td className="num px-2 py-1.5 text-right">{share(f.occupancy)}<span className="unit">%</span></td>
              <td className="px-2 py-1.5"><Staleness days={f.provenance.verified_days_ago} freshness={f.freshness} /></td>
              <td className="px-2 py-1.5 text-right">
                <button type="button" onClick={() => onEdit(f.id)} aria-pressed={editing === f.id}
                  className="screen-only whitespace-nowrap text-[12px] underline underline-offset-2">Change</button>
              </td>
            </tr>
          ))}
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
        className="label border border-ink bg-paper px-3 py-1.5 !text-ink rounded hover:bg-surface-2 disabled:opacity-50">
        Restore seeded values
      </button>
      {reset.isSuccess && <span className="text-[12px] text-ink-2">Seeded capability values restored.</span>}
      {reset.error && <span role="alert" className="text-[12px] text-outside">{reset.error.message}</span>}
    </span>
  )
}

const BOOLS: (keyof Capability)[] = ['ct', 'neurosurgery', 'general_surgery', 'orthopaedics', 'blood_bank', 'burns']
const NAMES: Record<string, string> = { ct: 'CT scanner', neurosurgery: 'Neurosurgery', general_surgery: 'General surgery', orthopaedics: 'Orthopaedics', blood_bank: 'Blood bank', burns: 'Burns unit' }

function CapabilityControl({ facility, facilities }: { facility: Facility | null; facilities: Facility[] }) {
  const qc = useQueryClient()
  const offline = useOffline()
  const detail = useFacility(facility?.id ?? null)
  const [draft, setDraft] = useState<Capability & { occupancy: number } | null>(
    facility ? { ...facility.capability, occupancy: facility.occupancy } : null)
  const [reason, setReason] = useState('')
  const [result, setResult] = useState<PatchResult | null>(null)
  const patch = useMutation({
    mutationFn: (p: CapabilityPatch) => api.patchCapability(facility!.id, p),
    onSuccess: (r) => { setResult(r); qc.invalidateQueries() },
  })
  const nameOf = (id: string) => facilities.find((f) => f.id === id)?.name ?? id

  if (!facility || !draft) {
    return (
      <>
        <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">Capability is a parameter</Label><HelpTip k="capabilityControl" /></div>
        <p className="text-[13px] text-ink-2">
          Choose <span className="text-ink">Change</span> on a facility to switch a capability off or on. Every incident on the
          corridor is re-decided against the new values, and the change is written to the audit trail.
        </p>
      </>
    )
  }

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
      <Label as="h2">Change capability</Label>
      <p className="mb-3 text-[13px] font-medium">{facility.name}</p>
      <fieldset disabled={offline || patch.isPending} className="space-y-2 text-[13px]">
        <div className="grid grid-cols-2 gap-1">
          {BOOLS.map((k) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" checked={draft[k] as boolean} onChange={(e) => setDraft({ ...draft, [k]: e.target.checked })} />
              {NAMES[k]}
            </label>
          ))}
        </div>
        <label className="flex items-center justify-between gap-2">CT hours (24x7 or HH:MM-HH:MM)
          <input className={`num w-32 ${input}`} value={draft.ct_hours ?? ''} onChange={(e) => setDraft({ ...draft, ct_hours: e.target.value })} />
        </label>
        <label className="flex items-center justify-between gap-2">Ventilated ICU beds
          <input className={`num w-20 ${input}`} type="number" min={0} max={500} value={draft.icu_ventilated}
            onChange={(e) => setDraft({ ...draft, icu_ventilated: Number(e.target.value) })} />
        </label>
        <label className="flex items-center justify-between gap-2">Occupancy (0 to 1)
          <input className={`num w-20 ${input}`} type="number" min={0} max={1} step={0.01} value={draft.occupancy}
            onChange={(e) => setDraft({ ...draft, occupancy: Number(e.target.value) })} />
        </label>
        <label className="flex flex-col gap-0.5">Reason, for the audit trail
          <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="scanner awaiting a part" />
        </label>
        <button type="submit" disabled={!dirty}
          className="label w-full border border-ink bg-paper py-1.5 !text-ink rounded hover:bg-surface-2 disabled:opacity-50">
          Apply and re-decide the corridor
        </button>
      </fieldset>

      {offline && <p className="mt-2 text-[12px] text-ink-2">Capability changes need the live API. Offline, the console serves committed fixtures.</p>}
      {patch.error && <p role="alert" className="mt-2 text-[12px] text-outside">{patch.error.message}</p>}

      {result && (
        <div role="status" className="mt-4 border-t border-rule pt-3">
          <p className="text-[15px]"><span className="num text-[20px] font-medium">{count(result.incidents_rerouted)}</span> incidents rerouted</p>
          {result.moved.length > 0 && (
            <ul className="mt-1 max-h-48 overflow-auto text-[12px]">
              {result.moved.map((mv) => (
                <li key={mv.incident_id} className="border-b border-rule py-0.5">
                  <span className="num">{mv.incident_id}</span> {nameOf(mv.from)} <span aria-label="to">→</span> {nameOf(mv.to)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {detail.data && detail.data.changes.length > 0 && (
        <div className="mt-4 border-t border-rule pt-3">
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
