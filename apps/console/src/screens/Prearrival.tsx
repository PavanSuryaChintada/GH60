import { Navigate, useParams } from 'react-router-dom'
import { useDecision, useIncidents, usePrearrival } from '../api/hooks'
import type { Candidate, Prearrival as Alert } from '../api/types'
import { isNight, useCase } from './Dispatch'
import { HelpTip } from '../components/HelpTip'
import { Icon } from '../components/Icons'
import { Missing } from '../components/ui'
import { byWeight, capabilityLabel, hour, minutes, probability, vehicleLabel, weight, wholeMin } from '../lib/format'

// What the receiving bay should have ready, per required capability.
const READY: Record<string, string> = {
  ct: 'CT scanner and radiographer',
  neurosurgery: 'Neurosurgeon',
  general_surgery: 'General surgeon and theatre',
  orthopaedics: 'Orthopaedic surgeon',
  blood_bank: 'Blood bank: crossmatch on arrival',
  icu_ventilated: 'Ventilated ICU bed',
  burns: 'Burns unit',
}

/** /prearrival with no id: the first seeded incident. */
export function PrearrivalIndex() {
  const incidents = useIncidents()
  const first = incidents.data?.[0]
  if (first) return <Navigate to={`/prearrival/${first.id}`} replace />
  return <div className="p-6"><Missing error={incidents.error} /></div>
}

/** A seeded incident: the alert comes from /api/prearrival. */
export function Prearrival() {
  const { id = '' } = useParams()
  const p = usePrearrival(id)
  // the receiving hospital's own row in the decision: which required capabilities it lacks
  const here = useDecision({ kind: 'incident', id }).data?.candidates.find((c) => c.facility_id === p.data?.facility.id)
  if (!p.data) return <div className="p-6"><Missing error={p.error} /></div>
  return <AlertView d={p.data} here={here} />
}

// shortcut: mirrors the caveat /api/prearrival sends; move it into /api/decide if they ever differ
const CALL_CAVEAT = 'Required capability is derived from a phone description. It is a prediction, not a diagnosis.'

/** A typed-in call is not a seeded incident, so its alert is read off the /api/decide answer. */
export function PrearrivalCall() {
  const c = useCase()
  const q = useDecision(c)
  const d = q.data
  if (!d || c.kind !== 'call') return <div className="p-6"><Missing error={q.error} /></div>
  const r = d.recommendation
  const alert: Alert = {
    incident_id: '', facility: { id: r.facility_id, name: r.facility_name }, eta_min: r.arrival_min,
    mechanism: null, entrapment: c.call.entrapment,
    conditions: { hour: c.call.hour, night: isNight(c.call.hour), rain: c.call.rain },
    required_capability: d.required_capability, confidence: d.confidence, profile_label: d.profile_label, caveat: CALL_CAVEAT,
  }
  return <AlertView d={alert} here={d.candidates.find((x) => x.facility_id === r.facility_id)} />
}

/** The receiving end: larger type, fewer elements, readable across a bay. */
function AlertView({ d, here }: { d: Alert; here?: Candidate }) {
  const caps = byWeight(d.required_capability)

  const fact = 'grid gap-x-8 gap-y-1 border-b border-rule py-5 md:grid-cols-[200px_minmax(0,1fr)] md:py-6'
  const term = 'label !text-[14px] pt-1 md:pt-3'

  return (
    <div data-tour="prearrival" className="print-page mx-auto max-w-[1200px] p-4 md:p-8">
      <p className="screen-only mb-3 text-[14px] text-ink-2">
        This is the alert the hospital gets once you send the ambulance. This demo does not contact a real ambulance or hospital.
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-ink px-4 py-3 text-paper md:px-6">
        <Icon name="bell" size={20} />
        <span className="font-cond text-[18px] font-semibold md:text-[20px]">Patient coming to {d.facility.name}</span>
        <span className="num text-[13px] text-rule-strong">{d.incident_id}</span>
        <HelpTip k="prearrival" />
      </div>

      <dl className="border-x-2 border-b-2 border-ink px-4 md:px-6">
        <div className={fact}>
          <dt className={term}>When</dt>
          <dd title={`ETA ${minutes(d.eta_min)} min from the call`}>
            <span className="num text-[88px] font-medium leading-none md:text-[128px]">{wholeMin(d.eta_min)}</span>
            <span className="ml-2 text-[24px] text-ink-2 md:text-[32px]">min after the call</span>
          </dd>
        </div>
        <div className={fact}>
          <dt className={term}>Who</dt>
          <dd className="text-[28px] font-semibold leading-tight md:text-[44px]">
            {d.mechanism ? `${vehicleLabel(d.mechanism)} crash` : 'Road crash'}{d.entrapment ? ', was trapped' : ''}
          </dd>
        </div>
        <div className={fact}>
          <dt className={term}>What</dt>
          <dd className="text-[28px] font-semibold leading-tight md:text-[44px]">{d.profile_label}</dd>
        </div>
        <div className={`${fact} border-b-0`}>
          <dt className={term}>Have ready</dt>
          <dd>
            <ul className="grid gap-x-10 md:grid-cols-2">
              {caps.map(([k, w]) => {
                const gone = here?.missing.some((m) => m === k)
                const tone = here ? (gone ? 'border-outside text-outside' : 'border-within text-within') : 'border-rule-strong'
                return (
                  <li key={k} className="flex items-center gap-3 border-b border-rule py-2.5 text-[22px] md:text-[26px]">
                    <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 ${tone}`}>
                      {here && <Icon name={gone ? 'cross' : 'check'} size={22} />}
                    </span>
                    <span className="flex-1 leading-tight" title={`Requirement weight ${weight(w)}`}>
                      {READY[k] ?? capabilityLabel(k)}
                      {here && <span className={`block text-[14px] ${gone ? 'text-outside' : 'text-within'}`}>{gone ? 'not listed here' : 'listed here'}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </dd>
        </div>
      </dl>

      <p className="mt-6 text-[15px] text-ink-2">
        Call at <span className="num text-ink">{hour(d.conditions.hour)}</span>{d.conditions.night ? ', night' : ''}{d.conditions.rain ? ', rain' : ''}.
        {' '}Confidence <span className="num text-ink">{probability(d.confidence)}</span>.
      </p>
      <p className="mt-3 border-l-4 border-marginal bg-surface-2 px-4 py-3 text-[16px]">{d.caveat}</p>
    </div>
  )
}
