import type { Freshness } from '../api/types'
import { count } from '../lib/format'
import { Chip } from './ui'

// DESIGN.md: fresh in --within, ageing in --marginal, stale or never checked in --outside.
const BANDS: Record<Freshness, { tone: 'within' | 'marginal' | 'outside'; word: string }> = {
  fresh: { tone: 'within', word: 'fresh' },
  ageing: { tone: 'marginal', word: 'ageing' },
  stale: { tone: 'outside', word: 'stale' },
  unknown: { tone: 'outside', word: 'never verified' },
}

/** A capability claim checked 203 days ago must look less trustworthy than one
 *  checked 19 days ago. */
export function Staleness({ days, freshness }:
  { days: number | null; freshness: Freshness | undefined }) {
  const band = BANDS[freshness ?? 'unknown']
  const text = days === null ? 'Capability never verified'
    : `Capability last verified ${count(days)} days ago (${band.word})`
  return (
    <Chip tone={band.tone} icon="clock" title={text}>
      {days === null ? 'Info never checked' : <>Info checked <span className="num">{count(days)}</span> days ago</>}
    </Chip>
  )
}
