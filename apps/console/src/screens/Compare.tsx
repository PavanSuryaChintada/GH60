import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDecision } from '../api/hooks'
import type { Decision, Side } from '../api/types'
import { matchWords, NearestLine, VerdictChip, VerdictLine } from '../components/Answer'
import { HelpTip } from '../components/HelpTip'
import { Icon } from '../components/Icons'
import { TimelineStrip } from '../components/TimelineStrip'
import { Label, Missing, Num, ScreenTitle, WhyButton } from '../components/ui'
import { callToSearch } from '../lib/case'
import { definitiveTone } from '../lib/colors'
import { byWeight, capabilityLabel, chance, hour, km, minutes, probability, weight } from '../lib/format'
import { useCase } from './Dispatch'

const TONE_TEXT: Record<string, string> = { within: 'text-within', marginal: 'text-marginal', outside: 'text-outside' }

export function Compare() {
  const c = useCase()
  const decision = useDecision(c)
  const [why, setWhy] = useState(false)
  const d = decision.data
  const back = c.kind === 'incident' ? `/incident/${c.id}` : `/call?${callToSearch(c.call)}`
  if (!d) return <div className="p-6"><Missing error={decision.error} /></div>

  const kmv = d.incident?.corridor_km ?? (c.kind === 'call' ? c.call.corridor_km : null)
  const h = d.incident?.hour ?? (c.kind === 'call' ? c.call.hour : null)
  const rain = d.incident?.rain ?? (c.kind === 'call' ? c.call.rain : false)
  const nameOf = (id: string | null) => d.candidates.find((x) => x.facility_id === id)?.facility_name ?? '—'
  const sides = [
    { title: 'Nearest hospital (current practice)', side: d.baseline, fill: 'bg-baseline' },
    { title: 'GH60', side: d.recommendation, fill: 'bg-chosen' },
  ]
  // one minute scale for both columns, so equal minutes are equal lengths
  const scale = Math.max(d.baseline.path_min, d.recommendation.path_min, d.golden_hour_min)

  return (
    <div className="print-page p-4 md:p-6">
      <ScreenTitle sub={<>
        {d.incident ? `${d.incident.id} · ` : ''}{d.profile_label} · NH-16 km <span className="num">{km(kmv)}</span> ·{' '}
        <span className="num">{hour(h)}</span> · {rain ? 'rain' : 'dry'} · <Link to={back} className="underline underline-offset-2">back to dispatch</Link>
      </>}>
        The nearest hospital and GH60, minute by minute<HelpTip k="compare" />
      </ScreenTitle>

      <div data-tour="compare" className="border-y border-rule py-6">
        <TimelineStrip decision={d} large />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <NearestLine d={d} className="max-w-[64ch] text-[19px]" />
        <WhyButton open={why} onClick={() => setWhy(!why)} controls="compare-why" />
      </div>

      {why && <div id="compare-why" className="mt-6 border-t border-rule pt-6">
      <div className="mb-6"><VerdictLine d={d} /></div>
      <div className="grid max-w-[1100px] gap-6 md:grid-cols-2">
        {sides.map((s) => (
          <Column key={s.title} {...s} d={d} scale={scale} onward={nameOf(s.side.onward_to)} />
        ))}
      </div>
      <p className="mt-2 text-[12px] text-ink-2">Expected time weights the transfer path by P(secondary transfer).</p>

      <div className="mt-10 max-w-[1100px]">
        <div className="mb-1 flex items-center border-b border-rule pb-1">
          <Label as="h2">Capability gap at {d.baseline.facility_name}</Label><HelpTip k="capabilityGap" />
        </div>
        <table className="w-full border-collapse text-[14px]">
          <caption className="sr-only">Required capability set, covered or missing under each policy</caption>
          <colgroup><col /><col className="w-[30%]" /><col className="w-[30%]" /></colgroup>
          <thead>
            <tr className="bg-surface-2">
              <th scope="col" className="label px-2 py-1.5 text-left">Required capability <span className="ml-1">weight</span></th>
              {sides.map(({ title }) => <th key={title} scope="col" className="label px-2 py-1.5 text-right">{title}</th>)}
            </tr>
          </thead>
          <tbody>
            {byWeight(d.required_capability).map(([k, w]) => (
              <tr key={k} className="border-b border-rule">
                <th scope="row" className="px-2 py-1.5 text-left font-normal">{capabilityLabel(k)} <span className="num ml-1 text-[12px] text-ink-2">{weight(w)}</span></th>
                {sides.map(({ title, side }) => {
                  const gone = side.missing.some((m) => m === k)
                  return (
                    <td key={title} className={`px-2 py-1.5 text-right ${gone ? 'text-outside' : 'text-within'}`}>
                      <span className="inline-flex items-center gap-1.5"><Icon name={gone ? 'cross' : 'check'} size={14} />{gone ? 'missing' : 'covered'}</span>
                    </td>
                  )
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
      </div>}
    </div>
  )
}

/** One policy: where it goes, whether that is inside the golden hour, and each
 *  segment of its path as a bar on the shared minute scale. */
function Column({ title, side, fill, d, scale, onward }:
  { title: string; side: Side; fill: string; d: Decision; scale: number; onward: string }) {
  const transfers = side.timeline.some((t) => t.key === 'leg2')
  return (
    <section aria-label={title} className="border border-rule-strong bg-paper">
      <h2 className={`label px-4 py-2 !text-paper ${fill}`}>{title}</h2>
      <div className="px-4 pb-4 pt-3">
        <p className="flex items-center gap-2 font-cond text-[20px] font-semibold leading-tight">
          <Icon name="hospital" size={18} className="text-ink-2" />{side.facility_name}
        </p>
        {transfers && <p className="mt-0.5 text-[13px] text-ink-2">then on to {onward}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
          <VerdictChip within={side.within_60} />
          <span title={`Capability match ${probability(side.capability_match)}`}>{matchWords(side)}</span>
        </p>

        <div className="mt-4 text-[13px] text-ink-2">Expected time to definitive care</div>
        <Num value={minutes(side.expected_definitive_min)} unit="min"
          className={`text-[34px] font-medium leading-none ${TONE_TEXT[definitiveTone(side.expected_definitive_min, d.golden_hour_min)]}`} />

        <ol className="mt-4 space-y-2">
          {side.timeline.map((t) => (
            <li key={t.key} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_3.5rem] items-center md:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3.5rem] gap-x-3 text-[13px]">
              <span className={t.key === 'stabilise' ? 'text-outside' : ''}>{t.label}</span>
              <span className="h-3 bg-surface-2">
                <span className={`block h-3 ${t.key === 'stabilise' ? 'bg-outside/70' : t.key === 'transport' || t.key === 'leg2' ? fill : 'bg-ink-3'}`}
                  style={{ width: `${(t.min / scale) * 100}%` }} />
              </span>
              <span className="num text-right">{minutes(t.min)}</span>
            </li>
          ))}
        </ol>
        <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-y-1 border-t border-rule pt-2 text-[13px]">
          <dt className="font-medium">Along this path</dt><dd className="num text-right font-medium">{minutes(side.path_min)}</dd>
          <dt className="text-ink-2">Chance of being moved again<HelpTip k="pTransfer" /></dt>
          <dd className="num text-right" title={`P(secondary transfer) ${probability(side.p_transfer)}`}>{chance(side.p_transfer)}</dd>
        </dl>
      </div>
    </section>
  )
}
