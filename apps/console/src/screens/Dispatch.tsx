import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCorridor, useDecision, useFacilities, useIncidents, useProfiles, type Case } from '../api/hooks'
import type { Anchor, Call, Decision, Facility, Incident } from '../api/types'
import { CandidateTable } from '../components/CandidateTable'
import type { FacilityFill, MapLayers } from '../components/CorridorDiagram'
import { HelpTip } from '../components/HelpTip'
import { MapView } from '../components/MapView'
import { RequiredChips } from '../components/SegmentBar'
import { TimelineStrip } from '../components/TimelineStrip'
import { Big, Label, Missing, Num } from '../components/ui'
import { callToSearch, searchToCall } from '../lib/case'
import { definitiveTone } from '../lib/colors'
import { count, hour, km, minutes, probability, vehicleLabel } from '../lib/format'
import { pointAtKm, routePath, type Place } from '../lib/geo'
import { verdict } from '../lib/verdict'

export function useCase(): Case {
  const { id } = useParams()
  const [search] = useSearchParams()
  return id ? { kind: 'incident', id } : { kind: 'call', call: searchToCall(search) }
}

export const caseKey = (c: Case) => (c.kind === 'incident' ? c.id : callToSearch(c.call))

export function Dispatch() {
  const c = useCase()
  const decision = useDecision(c)
  const corridor = useCorridor()
  const facilities = useFacilities()
  const d = decision.data
  const layers = d && corridor.data && facilities.data
    ? mapLayers(d, corridor.data.anchors, facilities.data.facilities, c)
    : { anchors: corridor.data?.anchors ?? [], facilities: [], crash: null, routes: [] }

  const r = d?.recommendation
  const caption = 'text-[12px] text-ink-2'

  return (
    <div className="dispatch print-page">
      {/* the answer comes first in the DOM too, for keyboard and screen-reader users */}
      <section aria-label="Answer" data-tour="answer" className="a-answer panel p-4">
        {d && r ? (
          <div key={caseKey(c)} className="fade-in xl:grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-x-8">
            <div>
              <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">Send the ambulance to</Label><HelpTip k="answer" /></div>
              <p className="text-[24px] font-medium leading-tight text-ink">{r.facility_name}</p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-8 gap-y-1">
                <div>
                  <div className={caption}>Definitive care</div>
                  <span data-figure="definitive">
                    <Big value={minutes(r.expected_definitive_min)} unit="min" className={TONE_TEXT[definitiveTone(r.expected_definitive_min, d.golden_hour_min)]} />
                  </span>
                </div>
                <div>
                  <div className={caption}>Arrives</div>
                  <Num value={minutes(r.arrival_min)} unit="min" />
                </div>
                <div>
                  <div className={caption}>Capability match</div>
                  <Num value={probability(r.capability_match)} />
                </div>
              </div>
            </div>
            <div className="xl:pt-6">
              <div className="xl:-mt-4"><VerdictLine d={d} large={false} /></div>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                <Link className="underline underline-offset-2" to={c.kind === 'incident' ? `/compare/${c.id}` : `/compare/call?${callToSearch(c.call)}`}>
                  Compare the two timelines
                </Link>
                {c.kind === 'incident' && (
                  <Link className="underline underline-offset-2" to={`/prearrival/${c.id}`}>Pre-arrival notification</Link>
                )}
              </div>
              <p className="mt-2 text-[11px] text-ink-3">GH60 ranks and explains. The dispatcher decides.</p>
            </div>
          </div>
        ) : <Missing error={decision.error} />}
      </section>

      <section aria-label="Intake" className="a-intake panel flex flex-col">
        <CallForm key={caseKey(c)} current={c} />
        <IncidentList current={c} />
        <div key={caseKey(c)} className="fade-in shrink-0 border-t border-rule p-4">
          {d ? <CaseDetail d={d} c={c} /> : <Missing error={decision.error} />}
        </div>
      </section>

      <section aria-label="Map" data-tour="map" className="a-map relative bg-paper">
        <div className="screen-only absolute left-2 top-2 z-10 border border-rule bg-paper px-1 py-0.5"><span className="label">Map</span><HelpTip k="map" /></div>
        <MapView layers={layers} />
      </section>

      <section aria-label="Decision" data-tour="destinations" className="a-decision panel p-4">
        {d ? (
          <div key={caseKey(c)} className="fade-in">
            <div className="mb-2 flex items-baseline justify-between">
              <div className="flex items-center"><Label>All destinations</Label><HelpTip k="destinations" /></div>
              <span className="num text-[10px] text-ink-3">n = {count(d.candidates.length)}</span>
            </div>
            <CandidateTable decision={d} />
            <p className="mt-2 text-[11px] text-ink-3">
              Top row: GH60 recommendation. <span aria-hidden>—</span> marks current practice.
            </p>
          </div>
        ) : <Missing error={decision.error} />}
      </section>

      <section aria-label="Timeline" data-tour="timeline" className="a-timeline panel flex items-center px-4 py-2">
        {d && <div key={caseKey(c)} className="fade-in min-w-0 flex-1"><TimelineStrip decision={d} /></div>}
        <HelpTip k="timeline" />
      </section>
    </div>
  )
}

const TONE_TEXT: Record<string, string> = { within: 'text-within', marginal: 'text-marginal', outside: 'text-outside' }

export function VerdictLine({ d, large = false }: { d: Decision; large?: boolean }) {
  const v = verdict(d)
  const cls = large ? 'text-[20px] leading-snug' : 'mt-4 text-[15px] leading-snug'
  if (v.kind === 'agrees') {
    return <p className={cls}>GH60 agrees with current practice for this case.</p>
  }
  return (
    <p className={cls}>
      <span className="font-medium">{v.baseline}</span> is{' '}
      {v.closer && <><Num value={v.closer} unit="min" /> closer{v.slower ? ' and ' : ''}</>}
      {v.slower && <><Num value={v.slower} unit="min" className="text-outside" /> slower to definitive care</>}
      {!v.slower && ' not slower to definitive care, but GH60 recommends otherwise'}.
    </p>
  )
}

// -------------------------------------------------------------------- map

function mapLayers(d: Decision, anchors: Anchor[], facs: Facility[], c: Case): MapLayers {
  const byId = new Map(facs.map((f) => [f.id, f]))
  const fill = (id: string): FacilityFill => {
    const cand = d.candidates.find((x) => x.facility_id === id)
    if (!cand) return 'none'
    return cand.missing.length === 0 ? 'complete' : cand.capability_match > 0 ? 'partial' : 'none'
  }
  const crashKm = d.incident?.corridor_km ?? (c.kind === 'call' ? c.call.corridor_km : 0)
  const crash = d.incident ? [d.incident.lon, d.incident.lat] as [number, number] : pointAtKm(anchors, crashKm)
  const at = (f: Facility | undefined): Place | null => (f ? { lon: f.lon, lat: f.lat, km: f.corridor_km } : null)
  const from: Place = { lon: crash[0], lat: crash[1], km: crashKm }
  const rec = at(byId.get(d.recommendation.facility_id))
  const base = at(byId.get(d.baseline.facility_id))
  const onward = at(byId.get(d.baseline.onward_to ?? ''))
  const routes: MapLayers['routes'] = []
  if (base && !d.agrees_with_current_practice) routes.push({ kind: 'baseline', coords: routePath(anchors, from, base) })
  if (base && onward && d.baseline.p_transfer > 0.5) routes.push({ kind: 'transfer', coords: routePath(anchors, base, onward) })
  if (rec) routes.push({ kind: 'chosen', coords: routePath(anchors, from, rec) })
  return {
    anchors,
    facilities: facs.map((f) => ({ id: f.id, name: f.name, lon: f.lon, lat: f.lat, fill: fill(f.id) })),
    crash,
    routes,
    labels: [
      // above-left: facility labels sit right, and the corridor runs NE to SW, so that quadrant is clear
      { text: `Crash, km ${km(crashKm)}`, at: crash, place: 'above-left' as const },
      ...(rec ? [{ text: d.recommendation.facility_name, at: [rec.lon, rec.lat] as [number, number] }] : []),
      ...(base && !d.agrees_with_current_practice ? [{ text: d.baseline.facility_name, at: [base.lon, base.lat] as [number, number] }] : []),
    ],
  }
}

// -------------------------------------------------------------------- intake

function CallForm({ current }: { current: Case }) {
  const navigate = useNavigate()
  const profiles = useProfiles()
  const [f, setF] = useState<Call>(current.kind === 'call' ? current.call : searchToCall(new URLSearchParams()))
  const set = (patch: Partial<Call>) => setF({ ...f, ...patch })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/call?${callToSearch(f)}`)
  }

  const input = 'w-full border border-rule-strong bg-paper px-2 py-1 text-[13px] rounded'
  return (
    <form onSubmit={submit} aria-label="New call" data-tour="call-form" className="screen-only shrink-0 border-b border-rule p-4">
      <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">New call</Label><HelpTip k="newCall" /></div>
      <div className="grid grid-cols-2 gap-2 text-[12px] text-ink-2">
          <label className="flex flex-col gap-0.5">Corridor km
            <input className={`num ${input}`} type="number" min={0} max={110} step={0.1} required
              value={f.corridor_km} onChange={(e) => set({ corridor_km: Number(e.target.value) })} />
          </label>
          <label className="flex flex-col gap-0.5">Hour of call
            <select className={`num ${input}`} value={f.hour} onChange={(e) => set({ hour: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hour(h)}</option>)}
            </select>
          </label>
          <label className="col-span-2 flex flex-col gap-0.5">Caller describes
            <select className={input} value={f.profile} onChange={(e) => set({ profile: e.target.value })}>
              {Object.entries(profiles.data ?? { [f.profile]: { label: f.profile } }).map(([k, p]) => (
                <option key={k} value={k}>{p.label}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={f.rain} onChange={(e) => set({ rain: e.target.checked })} /> Rain
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={f.entrapment} onChange={(e) => set({ entrapment: e.target.checked })} /> Entrapment
          </label>
          <button type="submit" className="label col-span-2 border border-ink bg-paper py-1 !text-ink rounded hover:bg-surface-2">
            Rank destinations
          </button>
      </div>
    </form>
  )
}

function IncidentList({ current }: { current: Case }) {
  const incidents = useIncidents()
  const navigate = useNavigate()
  const refs = useRef<(HTMLLIElement | null)[]>([])
  const list = incidents.data ?? []
  const sel = current.kind === 'incident' ? list.findIndex((i) => i.id === current.id) : -1
  const focusable = sel >= 0 ? sel : 0

  const onKey = (e: KeyboardEvent, i: number) => {
    const next = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1
      : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : null
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      navigate(`/incident/${list[i].id}`)
      return
    }
    if (next === null) return
    e.preventDefault()
    const n = Math.max(0, Math.min(list.length - 1, next))
    navigate(`/incident/${list[n].id}`)
    refs.current[n]?.focus()
  }

  return (
    <div className="screen-only flex flex-1 flex-col">
      <div className="flex items-baseline justify-between px-4 pb-1 pt-3">
        <div className="flex items-center"><Label as="h2" className="!m-0">Seeded incidents</Label><HelpTip k="incidents" /></div>
        <span className="num text-[10px] text-ink-3">n = {count(list.length)}</span>
      </div>
      <div className="grid grid-cols-[64px_44px_44px_1fr_44px] gap-x-1 border-b border-rule px-4 pb-1" aria-hidden>
        <span className="label">ID</span><span className="label text-right">km</span>
        <span className="label text-right">Hour</span><span /><span className="label">Injury</span>
      </div>
      <div className="px-4"><Missing error={incidents.error} /></div>
      <ul role="listbox" aria-label="Seeded incidents" className="max-h-[320px] min-h-[120px] flex-1 overflow-auto md:basis-0 md:max-h-none md:min-h-[320px] xl:min-h-[120px]">
        {list.map((inc: Incident, i) => (
          <li
            key={inc.id}
            ref={(el) => { refs.current[i] = el }}
            role="option"
            aria-selected={i === sel}
            tabIndex={i === focusable ? 0 : -1}
            onClick={() => navigate(`/incident/${inc.id}`)}
            onKeyDown={(e) => onKey(e, i)}
            aria-label={`${inc.id}, km ${km(inc.corridor_km)}, ${hour(inc.hour)}${inc.rain ? ', rain' : ''}, ${inc.severe ? 'severe' : 'stable'}, ${inc.profile_label}`}
            className={`grid cursor-default grid-cols-[64px_44px_44px_1fr_44px] items-center gap-x-1 border-l-2 px-4 py-0.5 pl-[14px] text-[12px] ${
              i === sel ? 'border-l-ink bg-surface-2' : 'border-l-transparent hover:bg-surface-2'}`}
          >
            <span className="num">{inc.id}</span>
            <span className="num text-right">{km(inc.corridor_km)}</span>
            <span className="num text-right">{hour(inc.hour)}</span>
            <span className="pl-1 text-[11px] text-ink-2">{inc.rain ? 'rain' : ''}</span>
            <span className={inc.severe ? 'text-ink' : 'text-ink-3'}>{inc.severe ? 'severe' : 'stable'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CaseDetail({ d, c }: { d: Decision; c: Case }) {
  const inc = d.incident
  const call = c.kind === 'call' ? c.call : null
  const kmv = inc?.corridor_km ?? call?.corridor_km
  const h = inc?.hour ?? call?.hour
  const rain = inc?.rain ?? call?.rain
  const entrapment = inc?.entrapment ?? call?.entrapment
  const night = inc?.night ?? (h !== undefined && (h >= 19 || h < 6))
  return (
    <>
      <Label as="h2" className="mb-1">{inc ? inc.id : 'Call'}</Label>
      <dl className="grid grid-cols-[112px_1fr] gap-y-0.5 text-[13px]">
        <dt className="text-ink-2">Location</dt><dd>NH-16 km <span className="num">{km(kmv)}</span></dd>
        <dt className="text-ink-2">Time</dt><dd><span className="num">{hour(h)}</span>{night ? ', night' : ''}</dd>
        <dt className="text-ink-2">Conditions</dt><dd>{rain ? 'Rain' : 'Dry'}</dd>
        {inc && <><dt className="text-ink-2">Vehicle</dt><dd>{vehicleLabel(inc.vehicle)}</dd></>}
        <dt className="text-ink-2">Entrapment</dt><dd>{entrapment ? 'Yes' : 'No'}</dd>
        <dt className="text-ink-2">Caller describes</dt><dd>{d.profile_label}</dd>
      </dl>

      <div className="mt-3 border-t border-rule pt-3">
        <div className="mb-1.5 flex items-center"><Label as="h3" className="!mb-0">Required capability</Label><HelpTip k="caseDetail" /></div>
        <RequiredChips required={d.required_capability} />
        <p className="mt-2 text-[13px]">
          <span className="label mr-2">Confidence</span>
          <span className="num">{probability(d.confidence)}</span>
        </p>
        <p className="text-[12px] text-ink-2">Derived from the call, not a diagnosis.</p>
      </div>
    </>
  )
}
