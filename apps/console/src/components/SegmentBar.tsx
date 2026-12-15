import type { RequiredCapability } from '../api/types'
import { byWeight, capabilityLabel, weight } from '../lib/format'

/** Capability match as segments, one per required capability, heaviest first:
 *  filled if the facility covers it, hollow if it is missing. Not a percentage:
 *  a dispatcher needs to see WHICH capability is absent. */
export function SegmentBar({ required, missing }:
  { required: RequiredCapability; missing: string[] }) {
  const caps = byWeight(required).map(([k]) => k)
  const gone = caps.filter((k) => missing.includes(k))
  const has = caps.filter((k) => !missing.includes(k))
  const text = [
    has.length ? `Covers ${has.map(capabilityLabel).join(', ')}` : '',
    gone.length ? `Missing ${gone.map(capabilityLabel).join(', ')}` : '',
  ].filter(Boolean).join('. ')
  return (
    <span role="img" aria-label={text} title={text} className="inline-flex gap-0.5 align-middle">
      {caps.map((k) => (
        <span
          key={k}
          data-segment={missing.includes(k) ? 'hollow' : 'filled'}
          className={missing.includes(k)
            ? 'block h-2.5 w-2 border border-outside bg-paper'
            : 'block h-2.5 w-2 border border-within bg-within'}
        />
      ))}
    </span>
  )
}

/** Required capability set as chips with their weights. */
export function RequiredChips({ required, missing = [] }:
  { required: RequiredCapability; missing?: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1">
      {byWeight(required).map(([k, w]) => (
        <li
          key={k}
          className={`flex items-center gap-1.5 border px-1.5 py-0.5 text-[12px] ${
            missing.includes(k) ? 'border-outside text-outside' : 'border-rule-strong bg-paper text-ink'}`}
        >
          {capabilityLabel(k)}
          <span className="num text-[11px] text-ink-2">{weight(w)}</span>
          {missing.includes(k) && <span className="sr-only">(missing)</span>}
        </li>
      ))}
    </ul>
  )
}
