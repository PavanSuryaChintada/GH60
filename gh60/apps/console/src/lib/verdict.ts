import type { Decision } from '../api/types'
import { minutes } from './format'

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
