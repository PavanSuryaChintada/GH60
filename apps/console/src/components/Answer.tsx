import type { Decision, Side } from '../api/types'
import { count, minutes } from '../lib/format'
import { verdict } from '../lib/verdict'
import { Num } from './ui'

/** The answer in plain words, for a crew or a first-time viewer. Every figure is
 *  from the decision service; the words around them are fixed. */
export function PlainAnswer({ d, className = '' }: { d: Decision; className?: string }) {
  const r = d.recommendation
  const b = d.baseline
  return (
    <p className={`max-w-[72ch] text-[15px] leading-relaxed ${className}`}>
      Send to {r.facility_name}: definitive care in{' '}
      <Num value={minutes(r.expected_definitive_min)} unit="min" className={r.within_60 ? 'text-within' : 'text-outside'} />,{' '}
      {r.within_60 ? 'within' : 'outside'} the golden hour.{' '}
      {d.agrees_with_current_practice
        ? 'It is also the nearest hospital that will admit.'
        : <>The nearest hospital that will admit, {b.facility_name}, would take{' '}
            <Num value={minutes(b.expected_definitive_min)} unit="min" className={b.within_60 ? 'text-within' : 'text-outside'} />.</>}
    </p>
  )
}

export function VerdictLine({ d, large = false }: { d: Decision; large?: boolean }) {
  const v = verdict(d)
  const cls = large ? 'text-[20px] leading-snug' : 'text-[15px] leading-snug'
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

/** The demo call in four seconds: expected time to definitive care under each policy,
 *  against the golden hour. Green inside it, red outside. */
export function DemoBars({ d, verdictLine = true }: { d: Decision; verdictLine?: boolean }) {
  const max = Math.max(d.baseline.expected_definitive_min, d.recommendation.expected_definitive_min, d.golden_hour_min) * 1.08
  const at = (v: number) => `${(v / max) * 100}%`
  const bar = (who: string, whoCls: string, s: Side) => (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="min-w-0 text-[14px]"><span className={`font-semibold ${whoCls}`}>{who}</span> <span className="text-ink-2">{s.facility_name}</span></span>
        <Num value={minutes(s.expected_definitive_min)} unit="min" className={`text-[22px] font-medium ${s.within_60 ? 'text-within' : 'text-outside'}`} />
      </div>
      <div className="mt-2 h-4 bg-surface-2">
        <div className={`h-4 ${s.within_60 ? 'bg-within' : 'bg-outside'}`} style={{ width: at(s.expected_definitive_min) }} />
      </div>
      <div className="mt-1 text-[12px] text-ink-2">
        {s.within_60 ? 'Within' : 'Outside'} the golden hour · arrives in <Num value={minutes(s.arrival_min)} unit="min" />
      </div>
    </div>
  )
  return (
    <div>
      <div className="relative space-y-6">
        {bar('Current practice', 'text-baseline', d.baseline)}
        {bar('GH60', 'text-chosen', d.recommendation)}
        {/* the golden hour, drawn across both bars */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ink" style={{ left: at(d.golden_hour_min) }} />
      </div>
      <div className="mt-3 text-[12px] text-ink-2">
        Line: the golden hour, <Num value={count(d.golden_hour_min)} unit="min" />. Bars: expected time to definitive care.
      </div>
      {verdictLine && <div className="mt-5 border-t border-rule pt-4"><VerdictLine d={d} /></div>}
    </div>
  )
}
