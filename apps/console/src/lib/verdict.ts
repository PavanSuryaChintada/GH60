import type { Decision } from '../api/types'
import { minutes, wholeMin } from './format'

export type Verdict =
  | { kind: 'agrees' }
  | { kind: 'differs'; baseline: string; closer: string | null; slower: string | null }

/** The whole argument in one sentence. The two deltas are the only arithmetic
 *  the console does, and it is subtraction of two API figures (BUILD_SPEC §1). */
export function verdict(d: Decision): Verdict {
  if (d.agrees_with_current_practice) return { kind: 'agrees' }
  const b = d.baseline
  const r = d.recommendation
  const closer = r.arrival_min - b.arrival_min
  const slower = b.expected_definitive_min - r.expected_definitive_min
  return {
    kind: 'differs',
    baseline: b.facility_name,
    closer: closer > 0 ? minutes(closer) : null,
    slower: slower > 0 ? minutes(slower) : null,
  }
}

/** The same comparison in the operator's whole minutes: the differences of the two
 *  floored figures the screen shows, so the sentence and the figures always agree.
 *  Positive `sooner`: the nearest hospital is reached first. Positive `later`: it
 *  treats later. */
export function nearest(d: Decision): { agrees: boolean; name: string; sooner: number; later: number } {
  const b = d.baseline
  const r = d.recommendation
  return {
    agrees: d.agrees_with_current_practice,
    name: b.facility_name,
    sooner: wholeMin(r.arrival_min) - wholeMin(b.arrival_min),
    later: wholeMin(b.expected_definitive_min) - wholeMin(r.expected_definitive_min),
  }
}
