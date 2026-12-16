import { Navigate, useParams } from 'react-router-dom'
import { useDecision, useIncidents, usePrearrival } from '../api/hooks'
import { HelpTip } from '../components/HelpTip'
import { Icon } from '../components/Icons'
import { Label, Missing } from '../components/ui'
import { byWeight, capabilityLabel, hour, minutes, probability, vehicleLabel, weight } from '../lib/format'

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

/** The receiving end: larger type, fewer elements, readable across a bay. */
export function Prearrival() {
  const { id = '' } = useParams()
  const p = usePrearrival(id)
  // the receiving hospital's own row in the decision: which required capabilities it lacks
  const here = useDecision({ kind: 'incident', id }).data?.candidates.find((c) => c.facility_id === p.data?.facility.id)
  const d = p.data
  if (!d) return <div className="p-6"><Missing error={p.error} /></div>
  const caps = byWeight(d.required_capability)

  return (
    <div data-tour="prearrival" className="print-page mx-auto max-w-[1100px] p-4 md:p-8">
      <div className="border-2 border-ink">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-ink px-4 py-2.5 text-paper md:px-6">
          <Icon name="bell" size={18} />
          <span className="label !text-paper">Incoming trauma · pre-arrival notification</span>
          <span className="num text-[13px] text-rule-strong">{d.incident_id}</span>
          <HelpTip k="prearrival" />
        </div>

        <div className="grid gap-6 px-4 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:px-6">
          <div>
            <Label as="div">Receiving hospital</Label>
            <h1 className="mt-1 flex items-center gap-2 font-cond text-[26px] font-semibold leading-tight md:text-[32px]">
              <Icon name="hospital" size={26} className="text-chosen" />{d.facility.name}
            </h1>
            <p className="mt-4 text-[22px] leading-snug md:text-[26px]">{d.profile_label}</p>
            <dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-1 text-[17px] md:grid-cols-[160px_1fr] md:text-[18px]">
              <dt className="text-ink-2">Mechanism</dt><dd>{vehicleLabel(d.mechanism)}</dd>
              <dt className="text-ink-2">Entrapment</dt><dd>{d.entrapment ? 'Yes' : 'No'}</dd>
              <dt className="text-ink-2">Call at</dt>
              <dd className="flex flex-wrap items-center gap-x-2">
                <span className="num">{hour(d.conditions.hour)}</span>{d.conditions.night ? 'night' : ''}
                {d.conditions.rain && <span className="inline-flex items-center gap-1"><Icon name="drop" size={16} />rain</span>}
              </dd>
            </dl>
          </div>
          <div className="border-t border-rule pt-4 md:border-l md:border-t-0 md:pl-8 md:pt-0 md:text-right">
            <Label as="div">ETA, minutes from the call</Label>
            <span className="num block text-[72px] font-medium leading-none md:text-[96px]">{minutes(d.eta_min)}</span>
            <span className="unit !text-[18px]">min</span>
          </div>
        </div>

        <section className="border-t border-rule px-4 py-5 md:px-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
            <Label as="h2">Have ready</Label>
            <span className="text-[14px] text-ink-2">Confidence <span className="num text-ink">{probability(d.confidence)}</span> · derived from the call</span>
          </div>
          <ul className="grid gap-x-8 md:grid-cols-2">
            {caps.map(([k, w]) => {
              const gone = here?.missing.some((m) => m === k)
              const tone = here ? (gone ? 'border-outside text-outside' : 'border-within text-within') : 'border-rule-strong'
              return (
                <li key={k} className="flex items-center gap-3 border-b border-rule py-2 text-[19px]">
                  <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 ${tone}`}>
                    {here && <Icon name={gone ? 'cross' : 'check'} size={18} />}
                  </span>
                  <span className="flex-1">
                    {READY[k] ?? capabilityLabel(k)}
                    {here && <span className={`ml-2 text-[13px] ${gone ? 'text-outside' : 'text-within'}`}>{gone ? 'not listed here' : 'listed here'}</span>}
                  </span>
                  <span className="num text-[13px] text-ink-2" title="Requirement weight">{weight(w)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <p className="mt-6 border-l-4 border-marginal bg-surface-2 px-4 py-3 text-[17px]">{d.caveat}</p>
    </div>
  )
}
