import { Fragment } from 'react'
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

/** Required capability set, heaviest first, weights aligned in a column. */
export function RequiredList({ required }: { required: RequiredCapability }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 text-[13px] leading-5">
      {byWeight(required).map(([k, w]) => (
        <Fragment key={k}>
          <dt>{capabilityLabel(k)}</dt>
          <dd className="num text-right">{weight(w)}</dd>
        </Fragment>
      ))}
    </dl>
  )
}
