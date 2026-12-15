import type { Freshness } from '../api/types'
import { count } from '../lib/format'

// DESIGN.md: fresh 3 filled within, ageing 2 filled marginal, stale 1 filled outside.
const BANDS: Record<Freshness, { filled: number; tone: string; word: string }> = {
  fresh: { filled: 3, tone: 'bg-within border-within', word: 'fresh' },
  ageing: { filled: 2, tone: 'bg-marginal border-marginal', word: 'ageing' },
  stale: { filled: 1, tone: 'bg-outside border-outside', word: 'stale' },
  unknown: { filled: 0, tone: '', word: 'never verified' },
}

/** A capability claim checked 203 days ago must look less trustworthy than one
 *  checked 19 days ago. */
export function Staleness({ days, freshness }:
  { days: number | null; freshness: Freshness | undefined }) {
  const band = BANDS[freshness ?? 'unknown']
  const text = days === null ? 'Capability never verified'
    : `Capability last verified ${count(days)} days ago (${band.word})`
  return (
    <span className="inline-flex items-center gap-1.5" title={text} aria-label={text} role="img">
      <span className="inline-flex gap-px">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`block h-2 w-1.5 border ${i < band.filled ? band.tone : 'border-rule-strong bg-paper'}`} />
        ))}
      </span>
      <span className="num text-[11px] text-ink-2">{days === null ? '—' : `${count(days)}d`}</span>
    </span>
  )
}
