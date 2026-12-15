import { Link } from 'react-router-dom'
import { useDecision } from '../api/hooks'
import type { Side } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { TimelineStrip } from '../components/TimelineStrip'
import { Label, Missing, Num, ScreenTitle } from '../components/ui'
import { callToSearch } from '../lib/case'
import { definitiveTone } from '../lib/colors'
import { byWeight, capabilityLabel, hour, km, minutes, probability, weight } from '../lib/format'
import { useCase, VerdictLine } from './Dispatch'

const TONE_TEXT: Record<string, string> = { within: 'text-within', marginal: 'text-marginal', outside: 'text-outside' }

// One column set for both tables below, so their figures align.
const th = 'px-2 py-1 text-left font-normal'
const td = 'px-2 py-1 text-right'
function Cols() {
  return <colgroup><col /><col className="w-[30%]" /><col className="w-[30%]" /></colgroup>
}

export function Compare() {
  const c = useCase()
  const decision = useDecision(c)
  const d = decision.data
  const back = c.kind === 'incident' ? `/incident/${c.id}` : `/call?${callToSearch(c.call)}`
  if (!d) return <div className="p-6"><Missing error={decision.error} /></div>

  const kmv = d.incident?.corridor_km ?? (c.kind === 'call' ? c.call.corridor_km : null)
  const h = d.incident?.hour ?? (c.kind === 'call' ? c.call.hour : null)
  const rain = d.incident?.rain ?? (c.kind === 'call' ? c.call.rain : false)
  const nameOf = (id: string | null) => d.candidates.find((x) => x.facility_id === id)?.facility_name ?? '—'
  const sides: { title: string; side: Side }[] = [
    { title: 'Current practice', side: d.baseline },
    { title: 'GH60', side: d.recommendation },
  ]
  const dest = (s: Side) => s.timeline.some((t) => t.key === 'leg2') ? `${s.facility_name}, then ${nameOf(s.onward_to)}` : s.facility_name
  // every segment either path has, in path order; keys are unique (handover2 for the second handover)
  const segments = [...new Map([...d.baseline.timeline, ...d.recommendation.timeline].map((t) => [t.key, t.label]))]
  const tone = (s: Side) => TONE_TEXT[definitiveTone(s.expected_definitive_min, d.golden_hour_min)]

  return (
    <div className="print-page p-6">
      <ScreenTitle sub={<>
        {d.incident ? `${d.incident.id} · ` : ''}{d.profile_label} · NH-16 km <span className="num">{km(kmv)}</span> ·{' '}
        <span className="num">{hour(h)}</span> · {rain ? 'rain' : 'dry'} · <Link to={back} className="underline underline-offset-2">back to dispatch</Link>
      </>}>
        Current practice and GH60, minute by minute<HelpTip k="compare" />
      </ScreenTitle>

      <div data-tour="compare" className="border-y border-rule py-4">
        <TimelineStrip decision={d} large />
      </div>

      <div className="mt-4"><VerdictLine d={d} large /></div>

      <div className="mt-8 max-w-[880px]">
        <table className="w-full border-collapse text-[13px]">
          <caption className="sr-only">Each policy's path to definitive care, segment by segment</caption>
          <Cols />
          <thead>
            <tr className="bg-surface-2 align-bottom">
              <th scope="col" className={`label ${th}`}>Segment</th>
              {sides.map(({ title, side }) => (
                <th key={title} scope="col" className={`${td} font-normal`}>
                  <div className="label">{title}</div>
                  <div className="text-[12px] text-ink-2">{dest(side)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {segments.map(([key, label]) => (
              <tr key={key} className="border-b border-rule">
                <th scope="row" className={`${th} ${key === 'stabilise' ? 'text-outside' : ''}`}>{label}</th>
                {sides.map(({ title, side }) => {
                  const seg = side.timeline.find((t) => t.key === key)
                  return <td key={title} className={`num ${td} ${seg ? '' : 'text-ink-3'}`}>{seg ? minutes(seg.min) : '—'}</td>
                })}
              </tr>
            ))}
            <tr className="border-b border-rule-strong">
              <th scope="row" className={`${th} !font-medium`}>Along this path</th>
              {sides.map(({ title, side }) => <td key={title} className={`num ${td} font-medium`}>{minutes(side.path_min)}</td>)}
            </tr>
            <tr className="border-b border-rule">
              <th scope="row" className={`${th} text-ink-2`}>P(secondary transfer)<HelpTip k="pTransfer" /></th>
              {sides.map(({ title, side }) => <td key={title} className={`num ${td}`}>{probability(side.p_transfer)}</td>)}
            </tr>
            <tr className="border-b border-rule">
              <th scope="row" className={`${th} !font-medium`}>Expected time to definitive care</th>
              {sides.map(({ title, side }) => (
                <td key={title} className={`${td} font-medium ${tone(side)}`}><Num value={minutes(side.expected_definitive_min)} unit="min" /></td>
              ))}
            </tr>
            <tr className="border-b border-rule">
              <th scope="row" className={`${th} text-ink-2`}>Golden hour</th>
              {sides.map(({ title, side }) => <td key={title} className={td}>{side.within_60 ? 'Within' : 'Outside'} the golden hour</td>)}
            </tr>
          </tbody>
        </table>
        <p className="mt-1 text-[11px] text-ink-3">Expected time weights the transfer path by P(secondary transfer).</p>

        <div className="mb-1 mt-8 flex items-center border-b border-rule pb-1">
          <Label as="h2">Capability gap at {d.baseline.facility_name}</Label><HelpTip k="capabilityGap" />
        </div>
        <table className="w-full border-collapse text-[13px]">
          <caption className="sr-only">Required capability set, covered or missing under each policy</caption>
          <Cols />
          <thead>
            <tr className="bg-surface-2">
              <th scope="col" className={`label ${th}`}>Required capability <span className="ml-1">weight</span></th>
              {sides.map(({ title }) => <th key={title} scope="col" className={`label ${td}`}>{title}</th>)}
            </tr>
          </thead>
          <tbody>
            {byWeight(d.required_capability).map(([k, w]) => (
              <tr key={k} className="border-b border-rule">
                <th scope="row" className={th}>{capabilityLabel(k)} <span className="num ml-1 text-[12px] text-ink-2">{weight(w)}</span></th>
                {sides.map(({ title, side }) => {
                  const gone = side.missing.some((m) => m === k)
                  return <td key={title} className={`${td} ${gone ? 'text-outside' : 'text-within'}`}>{gone ? 'missing' : 'covered'}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[13px] text-ink-2">
          {d.baseline.missing.length === 0
            ? 'Covers the required capability set.'
            : <>Missing: {d.baseline.missing.map(capabilityLabel).join(', ')}.
                {d.baseline.onward_to && <> Secondary transfer to {nameOf(d.baseline.onward_to)}.</>}</>}
        </p>
      </div>
    </div>
  )
}
