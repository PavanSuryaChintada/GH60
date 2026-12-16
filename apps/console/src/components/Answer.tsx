import type { Candidate, Decision, RequiredCapability, Side } from '../api/types'
import { byWeight, CAPABILITY_SHORT, capabilityLabel, count, minutes } from '../lib/format'
import { nearest, verdict } from '../lib/verdict'
import { Chip, Num } from './ui'

/** One chip per required capability, heaviest first: solid green tick where the
 *  facility has it, outlined red cross where it does not. */
export function CapChips({ required, missing }: { required: RequiredCapability; missing: string[] }) {
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {byWeight(required).map(([k]) => {
        const gone = missing.includes(k)
        return (
          <Chip key={k} tone={gone ? 'outside' : 'within'} solid={!gone} icon={gone ? 'cross' : 'check'} data-cap={gone ? 'no' : 'yes'}
            title={`${capabilityLabel(k)}: ${gone ? 'missing' : 'has it'}`}>
            {CAPABILITY_SHORT[k] ?? capabilityLabel(k)}<span className="sr-only">{gone ? ', missing' : ', has it'}</span>
          </Chip>
        )
      })}
    </span>
  )
}

/** In time / Too late, against the golden hour. */
export const VerdictChip = ({ within }: { within: boolean }) =>
  <Chip tone={within ? 'within' : 'outside'} solid>{within ? 'In time' : 'Too late'}</Chip>

/** Capability match in words. */
export const matchWords = (c: Candidate) =>
  c.missing.length === 0 ? 'Has everything this injury needs'
    : c.capability_match === 0 ? 'Has none of what this injury needs' : 'Has some of what this injury needs'

/** "Nearest hospital: CHC Cheepurupalli. 17 min closer, but treatment starts 56 min
 *  later." In the whole minutes the screen shows. */
export function NearestLine({ d, className = '' }: { d: Decision; className?: string }) {
  const n = nearest(d)
  if (n.agrees) return <p className={className}>This is also the nearest hospital.</p>
  const fig = (v: number) => <span className="num font-semibold">{Math.abs(v)}</span>
  const drive = n.sooner > 0 ? <>{fig(n.sooner)} min closer</> : n.sooner < 0 ? <>{fig(n.sooner)} min farther</> : <>Same drive</>
  const care = n.later > 0 ? <>treatment starts {fig(n.later)} min later</> : n.later < 0 ? <>treatment starts {fig(n.later)} min sooner</> : <>treatment starts at the same time</>
  return (
    <p className={`leading-snug ${className}`}>
      <span title="Current practice: the nearest facility that will admit, excluding PHCs">Nearest hospital</span>:{' '}
      <span className="font-semibold">{n.name}</span>. {drive}{n.sooner > 0 && n.later > 0 ? ', but ' : ', and '}
      <span className={n.later > 0 ? 'text-outside' : ''}>{care}</span>.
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
