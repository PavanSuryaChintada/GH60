import { Navigate, useParams } from 'react-router-dom'
import { useIncidents, usePrearrival } from '../api/hooks'
import { HelpTip } from '../components/HelpTip'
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
  const d = p.data
  if (!d) return <div className="p-6"><Missing error={p.error} /></div>
  const caps = byWeight(d.required_capability)

  return (
    <div data-tour="prearrival" className="print-page mx-auto max-w-[1100px] p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
        <div>
          <div className="flex items-center"><Label as="div">Pre-arrival notification · {d.incident_id}</Label><HelpTip k="prearrival" /></div>
          <h1 className="font-cond text-[32px] font-semibold leading-tight">{d.facility.name}</h1>
        </div>
        <div className="text-right">
          <Label as="div">ETA, minutes from the call</Label>
          <span className="num text-[56px] font-medium leading-none">{minutes(d.eta_min)}</span>
          <span className="unit ml-1 !text-[16px]">min</span>
        </div>
      </div>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <section>
          <div className="mb-3 border-b border-rule pb-1"><Label as="h2">Patient</Label></div>
          <p className="text-[24px] leading-snug">{d.profile_label}</p>
          <dl className="mt-3 grid grid-cols-[160px_1fr] gap-y-1 text-[18px]">
            <dt className="text-ink-2">Mechanism</dt><dd>{vehicleLabel(d.mechanism)}</dd>
            <dt className="text-ink-2">Entrapment</dt><dd>{d.entrapment ? 'Yes' : 'No'}</dd>
            <dt className="text-ink-2">Call at</dt>
            <dd><span className="num">{hour(d.conditions.hour)}</span>{d.conditions.night ? ', night' : ''}{d.conditions.rain ? ', rain' : ''}</dd>
          </dl>
        </section>
        <section>
          <div className="mb-3 border-b border-rule pb-1"><Label as="h2">Have ready</Label></div>
          <ul className="space-y-1 text-[20px]">
            {caps.map(([k, w]) => (
              <li key={k} className="flex items-baseline justify-between gap-4 border-b border-rule pb-1">
                <span>{READY[k] ?? capabilityLabel(k)}</span>
                <span className="num text-[14px] text-ink-2" title="Requirement weight">{weight(w)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[18px]">
            <span className="label mr-2">Confidence</span><span className="num">{probability(d.confidence)}</span>
          </p>
        </section>
      </div>

      <p className="mt-8 border-l-4 border-marginal bg-surface-2 px-4 py-3 text-[18px]">{d.caveat}</p>
    </div>
  )
}
