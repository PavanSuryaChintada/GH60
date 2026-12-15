import { Link } from 'react-router-dom'
import { useDecision } from '../api/hooks'
import type { Decision, Side } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { RequiredChips } from '../components/SegmentBar'
import { TimelineStrip } from '../components/TimelineStrip'
import { Label, Missing, Num, Panel, ScreenTitle } from '../components/ui'
import { callToSearch } from '../lib/case'
import { definitiveTone } from '../lib/colors'
import { capabilityLabel, hour, km, minutes, probability } from '../lib/format'
import { useCase, VerdictLine } from './Dispatch'

const TONE_TEXT: Record<string, string> = { within: 'text-within', marginal: 'text-marginal', outside: 'text-outside' }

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

  return (
    <div className="print-page p-6">
      <ScreenTitle sub={<>
        {d.incident ? `${d.incident.id} · ` : ''}{d.profile_label} · NH-16 km <span className="num">{km(kmv)}</span> ·{' '}
        <span className="num">{hour(h)}</span> · {rain ? 'rain' : 'dry'} · <Link to={back} className="underline underline-offset-2">back to dispatch</Link>
      </>}>
        Current practice and GH60, minute by minute<HelpTip k="compare" />
      </ScreenTitle>

      <Panel className="border border-rule" data-tour="compare">
        <TimelineStrip decision={d} large />
      </Panel>

      <div className="mt-4"><VerdictLine d={d} large /></div>

      <div className="mt-6 grid gap-px bg-rule md:grid-cols-2">
        <Derivation title="Current practice" side={d.baseline} d={d} onward={nameOf(d.baseline.onward_to)} />
        <Derivation title="GH60" side={d.recommendation} d={d} onward={nameOf(d.recommendation.onward_to)} />
      </div>

      <div className="mt-px grid gap-px bg-rule md:grid-cols-2">
        <Panel>
          <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">Capability gap at {d.baseline.facility_name}</Label><HelpTip k="capabilityGap" /></div>
          {d.baseline.missing.length === 0
            ? <p className="text-[13px]">Covers the required capability set.</p>
            : <>
                <RequiredChips required={d.required_capability} missing={d.baseline.missing} />
                <p className="mt-2 text-[13px] text-ink-2">
                  Missing: {d.baseline.missing.map(capabilityLabel).join(', ')}.
                  {d.baseline.onward_to && <> Secondary transfer to {nameOf(d.baseline.onward_to)}.</>}
                </p>
              </>}
        </Panel>
        <Panel>
          <div className="mb-2 flex items-center"><Label as="h2" className="!mb-0">P(secondary transfer)</Label><HelpTip k="pTransfer" /></div>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-[13px]">
            <dt>Current practice, {d.baseline.facility_name}</dt>
            <dd className="num text-right text-[20px]">{probability(d.baseline.p_transfer)}</dd>
            <dt>GH60, {d.recommendation.facility_name}</dt>
            <dd className="num text-right text-[20px]">{probability(d.recommendation.p_transfer)}</dd>
          </dl>
        </Panel>
      </div>
    </div>
  )
}

function Derivation({ title, side, d, onward }: { title: string; side: Side; d: Decision; onward: string }) {
  const tone = TONE_TEXT[definitiveTone(side.expected_definitive_min, d.golden_hour_min)]
  const transferred = side.timeline.some((t) => t.key === 'leg2')
  return (
    <Panel>
      <Label as="h2">{title}</Label>
      <p className="mb-2 text-[13px] font-medium">{side.facility_name}{transferred ? `, then ${onward}` : ''}</p>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="bg-surface-2 text-left">
            <th scope="col" className="label px-2 py-1">Segment</th>
            <th scope="col" className="label px-2 py-1 text-right">min</th>
          </tr>
        </thead>
        <tbody>
          {side.timeline.map((s) => (
            <tr key={s.key} className="border-b border-rule">
              <td className={`px-2 py-1 ${s.key === 'stabilise' ? 'text-outside' : ''}`}>{s.label}</td>
              <td className="num px-2 py-1 text-right">{minutes(s.min)}</td>
            </tr>
          ))}
          <tr className="border-b border-rule-strong">
            <th scope="row" className="px-2 py-1 text-left font-medium">Along this path</th>
            <td className="num px-2 py-1 text-right font-medium">{minutes(side.path_min)}</td>
          </tr>
          <tr className="border-b border-rule">
            <td className="px-2 py-1 text-ink-2">P(secondary transfer)</td>
            <td className="num px-2 py-1 text-right">{probability(side.p_transfer)}</td>
          </tr>
          <tr>
            <th scope="row" className="px-2 py-1 text-left font-medium">Expected time to definitive care</th>
            <td className={`px-2 py-1 text-right font-medium ${tone}`}><Num value={minutes(side.expected_definitive_min)} unit="min" /></td>
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-ink-3">
        {side.within_60 ? 'Within' : 'Outside'} the golden hour. Expected time weights the transfer path by P(secondary transfer).
      </p>
    </Panel>
  )
}
