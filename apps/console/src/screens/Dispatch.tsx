import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCorridor, useDecision, useFacilities, useIncidents, useProfiles, type Case } from '../api/hooks'
import type { Anchor, Call, Decision, Facility, Incident } from '../api/types'
import { CapChips, matchWords, NearestLine } from '../components/Answer'
import { CandidateTable } from '../components/CandidateTable'
import type { FacilityFill, MapLayers } from '../components/CorridorDiagram'
import { HelpTip } from '../components/HelpTip'
import { Icon } from '../components/Icons'
import { MapView } from '../components/MapView'
import { Staleness } from '../components/Staleness'
import { TimelineStrip } from '../components/TimelineStrip'
import { StepNo } from '../components/Site'
import { Chip, Dur, Label, Missing, Num, WhyButton } from '../components/ui'

const btn = 'inline-flex h-10 items-center border px-4 text-[14px] font-semibold rounded'
import { callToSearch, searchToCall } from '../lib/case'
import { clock, recordSent, sentFor, useSent, waitingCalls } from '../lib/sent'
import { Progress } from '../components/Progress'
import { chance, count, hour, km, minutes, probability, vehicleLabel } from '../lib/format'
import { pointAtKm, routePath, type Place } from '../lib/geo'

export function useCase(): Case {
  const { id } = useParams()
  const [search] = useSearchParams()
  return id ? { kind: 'incident', id } : { kind: 'call', call: searchToCall(search) }
}

export const isNight = (h: number) => h >= 19 || h < 6

export const caseKey = (c: Case) => (c.kind === 'incident' ? c.id : callToSearch(c.call))

export function Dispatch() {
  const c = useCase()
  const decision = useDecision(c)
  const corridor = useCorridor()
  const facilities = useFacilities()
  const [why, setWhy] = useState(false)
  const d = decision.data
  const layers = d && corridor.data && facilities.data
    ? mapLayers(d, corridor.data.anchors, facilities.data.facilities, c)
    : { anchors: corridor.data?.anchors ?? [], facilities: [], crash: null, routes: [] }

  const r = d?.recommendation
  const recFacility = facilities.data?.facilities.find((f) => f.id === r?.facility_id)

  // step 3: send, then see it marked sent here, in Calls and in the Log
  const log = useSent()
  const incidents = useIncidents()
  const sent = sentFor(log, caseKey(c))
  const next = waitingCalls(incidents.data ?? [], log).find((i) => c.kind !== 'incident' || i.id !== c.id)
  const where = c.kind === 'call' ? c.call : d?.incident
  const send = () => {
    if (!d || !r || !where) return
    recordSent({
      key: caseKey(c), call: c.kind === 'incident' ? c.id : 'Typed-in call', km: where.corridor_km, hour: where.hour,
      injury: d.profile_label, facility: r.facility_name, facility_id: r.facility_id,
      eta_min: r.arrival_min, treated_min: r.expected_definitive_min,
    })
  }
  const primary = `${btn} border-chosen bg-chosen text-paper hover:border-ink hover:bg-ink`
  const secondary = `${btn} border-ink bg-paper text-ink hover:bg-surface-2`

  return (
    <div className="dispatch print-page">
      {/* the answer comes first in the DOM too, for keyboard and screen-reader users */}
      <section aria-label="Answer" data-tour="answer" className="a-answer panel border-l-4 border-chosen">
        {/* the tint sits on an inner layer: over the panel's white, not the grey grid behind it */}
        <div className="h-full bg-chosen/5 px-5 py-6 md:px-8 md:py-7">
        {d && r ? (
          <div key={caseKey(c)} className="fade-in">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex items-center gap-2"><StepNo n={2} done={!!sent} /><h2 className="text-[15px] font-semibold text-chosen">Send the ambulance to</h2><HelpTip k="answer" /></div>
              <CallChips d={d} c={c} />
            </div>
            <p className="mt-2 flex items-start gap-3 font-cond text-[30px] font-semibold leading-[1.1] md:text-[44px]">
              <Icon name="hospital" size={36} className="mt-1 hidden text-chosen md:block" />{r.facility_name}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
              <p data-figure="definitive" title={`Expected time to definitive care: ${minutes(r.expected_definitive_min)} min`}
                className="text-[22px] leading-none md:text-[28px]">
                Treated at <Dur v={r.expected_definitive_min} className={`font-semibold ${r.within_60 ? 'text-within' : 'text-outside'}`} />
                <span className={r.within_60 ? 'text-within' : 'text-outside'}> — {r.within_60 ? 'in time' : 'misses the golden hour'}</span>
              </p>
              <CapChips required={d.required_capability} missing={r.missing} />
              {recFacility && <Staleness days={recFacility.provenance.verified_days_ago} freshness={recFacility.freshness} />}
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-4">
              <NearestLine d={d} className="max-w-[60ch] text-[17px] md:text-[19px]" />
              <WhyButton open={why} onClick={() => setWhy(!why)} controls="why-panel" label="Why this hospital?" data-tour="why" />
            </div>
            {why && <Why d={d} />}
            <div className="screen-only mt-6 flex flex-wrap items-center gap-3">
              <StepNo n={3} done={!!sent} />
              {sent ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border border-within bg-within/10 px-3 py-2">
                    <p role="status" className="flex items-center gap-2 text-[15px] font-semibold text-within">
                      <Icon name="check" size={18} />Ambulance sent to {sent.facility} at <span className="num">{clock(sent.at)}</span>
                    </p>
                    <Progress s={sent} />
                  </div>
                  <Link className={secondary} to={c.kind === 'incident' ? `/prearrival/${c.id}` : `/prearrival/call?${callToSearch(c.call)}`}>See hospital alert</Link>
                  {next && <Link className={primary} to={`/incident/${next.id}`}>Next call: <span className="num ml-1">{next.id}</span></Link>}
                </>
              ) : (
                <>
                  <button type="button" onClick={send} className={primary}>
                    <Icon name="ambulance" size={18} className="mr-2" />Send ambulance here
                  </button>
                  <Link className={secondary} to={c.kind === 'incident' ? `/compare/${c.id}` : `/compare/call?${callToSearch(c.call)}`}>
                    See both trips
                  </Link>
                </>
              )}
              <span className="text-[13px] text-ink-2 xl:ml-auto">GH60 suggests. You decide.</span>
            </div>
          </div>
        ) : <Missing error={decision.error} />}
        </div>
      </section>

      <section aria-label="Intake" className="a-intake panel flex flex-col">
        <CallForm key={`${caseKey(c)}:${d?.incident ? 1 : 0}`} current={c} incident={d?.incident} done={!!sent} />
        <IncidentList current={c} />
      </section>

      <section aria-label="Map" data-tour="map" className="a-map panel flex flex-col">
        <div className="screen-only flex shrink-0 items-center border-b border-rule px-4 py-1"><Label as="h2">Map</Label><HelpTip k="map" /></div>
        <div className="relative min-h-0 flex-1"><MapView layers={layers} /></div>
      </section>

      <section aria-label="Decision" data-tour="destinations" className="a-decision panel px-4 pb-4 pt-3">
        {d ? (
          <div key={caseKey(c)} className="fade-in">
            <div className="mb-1 flex items-center border-b border-rule pb-1">
              <Label>All hospitals, best first</Label><HelpTip k="destinations" />
            </div>
            <CandidateTable decision={d} limit={3} />
          </div>
        ) : <Missing error={decision.error} />}
      </section>
    </div>
  )
}

/** Where and when the call is, as chips: the facts the answer depends on. */
function CallChips({ d, c }: { d: Decision; c: Case }) {
  const inc = d.incident
  const call = c.kind === 'call' ? c.call : null
  const h = inc?.hour ?? call?.hour
  const night = inc?.night ?? (h !== undefined && isNight(h))
  return (
    <span className="flex flex-wrap items-center gap-1.5 md:ml-auto">
      <Chip icon="pin">km <span className="num">{km(inc?.corridor_km ?? call?.corridor_km)}</span></Chip>
      <Chip icon="clock"><span className="num">{hour(h)}</span></Chip>
      {night && <Chip>Night</Chip>}
      {(inc?.rain ?? call?.rain) && <Chip icon="drop">Rain</Chip>}
      {(inc?.entrapment ?? call?.entrapment) && <Chip>Person trapped</Chip>}
      {inc && <Chip>{vehicleLabel(inc.vehicle)}</Chip>}
      <Chip tone="neutral" solid>{d.profile_label}</Chip>
    </span>
  )
}

/** The evidence for the answer: what the injury needs and who has it, the chance
 *  of being moved again, and where the minutes go. */
function Why({ d }: { d: Decision }) {
  const sides = [
    { who: "GH60's pick", side: d.recommendation },
    { who: 'Nearest hospital', side: d.baseline },
  ]
  return (
    <div id="why-panel" className="mt-5 grid gap-x-10 gap-y-8 border-t border-rule pt-5 xl:grid-cols-2">
      <div>
        <div className="mb-2 flex items-center border-b border-rule pb-1">
          <Label as="h3">What this injury needs</Label><HelpTip k="caseDetail" />
        </div>
        <ul className="space-y-3">
          {sides.map(({ who, side }) => (
            <li key={who}>
              <div className="text-[14px]"><span className="font-semibold">{who}:</span> {side.facility_name}</div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px]">
                <CapChips required={d.required_capability} missing={side.missing} />
                <span>{matchWords(side)}.</span>
              </div>
              <div className="mt-1 text-[14px] text-ink-2" title={`P(secondary transfer) ${probability(side.p_transfer)}`}>
                <span className="num text-ink">{chance(side.p_transfer)}</span> chance this patient gets moved again.
                Treatment expected at <Num value={minutes(side.expected_definitive_min)} unit="min" />.
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-ink-2">
          Based on what the caller said. Not a diagnosis. Confidence <span className="num text-ink">{probability(d.confidence)}</span>.
        </p>
      </div>
      <div>
        <div className="mb-2 flex items-center border-b border-rule pb-1"><Label as="h3">Time, step by step</Label><HelpTip k="timeline" /></div>
        <TimelineStrip decision={d} />
      </div>
    </div>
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

export function CallForm({ current, incident, done = false }: { current: Case; incident?: Incident; done?: boolean }) {
  const navigate = useNavigate()
  const profiles = useProfiles()
  // a picked sample crash fills the form, so the form always describes what is on screen
  const [f, setF] = useState<Call>(current.kind === 'call' ? current.call
    : incident ? { corridor_km: incident.corridor_km, hour: incident.hour, profile: incident.profile, rain: incident.rain, entrapment: incident.entrapment }
    : searchToCall(new URLSearchParams()))
  const set = (patch: Partial<Call>) => setF({ ...f, ...patch })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/call?${callToSearch(f)}`)
  }

  const input = 'w-full border border-rule-strong bg-paper px-2 py-1.5 text-[13px] text-ink rounded hover:border-ink-2'
  return (
    <form onSubmit={submit} aria-label="New call" data-tour="call-form" className="screen-only shrink-0 px-4 pb-4 pt-3">
      <div className="mb-3 flex items-center gap-2"><StepNo n={1} done={done} /><h2 className="text-[15px] font-semibold">Enter the crash</h2><HelpTip k="newCall" /></div>
      <div className="grid grid-cols-[76px_92px_minmax(0,1fr)] gap-2 text-[12px] text-ink-2">
        <label className="flex flex-col gap-0.5">Where (km)
          <input className={`num ${input}`} type="number" min={0} max={110} step={0.1} required
            value={f.corridor_km} onChange={(e) => set({ corridor_km: Number(e.target.value) })} />
        </label>
        <label className="flex flex-col gap-0.5">Time
          <select className={`num ${input}`} value={f.hour} onChange={(e) => set({ hour: Number(e.target.value) })}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hour(h)}</option>)}
          </select>
        </label>
        <div className="flex flex-col justify-end gap-0.5 pb-0.5">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={f.rain} onChange={(e) => set({ rain: e.target.checked })} /> Raining
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={f.entrapment} onChange={(e) => set({ entrapment: e.target.checked })} /> Person trapped
          </label>
        </div>
        <label className="col-span-3 flex flex-col gap-0.5">Injury
          <select className={input} value={f.profile} onChange={(e) => set({ profile: e.target.value })}>
            {Object.entries(profiles.data ?? { [f.profile]: { label: f.profile } }).map(([k, p]) => (
              <option key={k} value={k}>{p.label}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="label col-span-3 border border-chosen bg-chosen py-2 !text-paper rounded hover:border-ink hover:bg-ink">
          Find hospital
        </button>
      </div>
    </form>
  )
}

function IncidentList({ current }: { current: Case }) {
  const incidents = useIncidents()
  const navigate = useNavigate()
  const log = useSent()
  const refs = useRef<(HTMLLIElement | null)[]>([])
  const list = incidents.data ?? []
  const nSent = list.filter((i) => sentFor(log, i.id)).length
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
      <div className="mx-4 flex items-center border-b border-rule pb-1">
        <h2 className="text-[14px] font-semibold">Or pick a sample crash</h2><HelpTip k="incidents" />
        <span className="ml-auto text-[12px] text-ink-2"><span className="num">{count(list.length)}</span> crashes, <span className="num">{count(nSent)}</span> sent</span>
      </div>
      <div className="grid grid-cols-[64px_44px_44px_1fr_44px_16px] gap-x-1 bg-surface-2 px-4 py-0.5" aria-hidden>
        <span className="label">Crash</span><span className="label text-right">km</span>
        <span className="label text-right">Time</span><span /><span className="label">Type</span><span />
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
            aria-label={`${inc.id}, km ${km(inc.corridor_km)}, ${hour(inc.hour)}${inc.rain ? ', rain' : ''}, ${inc.severe ? 'serious' : 'minor'}, ${inc.profile_label}${sentFor(log, inc.id) ? ', ambulance sent' : ''}`}
            className={`grid cursor-default grid-cols-[64px_44px_44px_1fr_44px_16px] items-center gap-x-1 border-l-2 px-4 py-0.5 pl-[14px] text-[12px] ${
              i === sel ? 'border-l-ink bg-surface-2' : sentFor(log, inc.id) ? 'border-l-within bg-within/10 hover:bg-within/20' : 'border-l-transparent hover:bg-surface-2'}`}
          >
            <span className="num">{inc.id}</span>
            <span className="num text-right">{km(inc.corridor_km)}</span>
            <span className="num text-right">{hour(inc.hour)}</span>
            <span className="pl-1 text-[11px] text-ink-2">{inc.rain ? 'rain' : ''}</span>
            <span className={inc.severe ? 'text-ink' : 'text-ink-2'}>{inc.severe ? 'Serious' : 'Minor'}</span>
            <span>{sentFor(log, inc.id) && <Icon name="check" size={14} className="text-within" />}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
