import { useState } from 'react'
import type { Candidate, Decision } from '../api/types'
import { capabilityLabel, chance, minutes, probability } from '../lib/format'
import { CapChips, VerdictChip } from './Answer'
import { Chip, Dur } from './ui'

/** The recommendation first, then every other candidate by expected time to
 *  definitive care. For severe cases that is simply the API's order; for stable
 *  cases GH60 deliberately does not pick the minimum (it never escalates). */
export function orderCandidates(d: Decision): Candidate[] {
  const rec = d.candidates.find((c) => c.facility_id === d.recommendation.facility_id)
  const rest = d.candidates
    .filter((c) => c !== rec)
    .sort((a, b) => a.expected_definitive_min - b.expected_definitive_min)
  return rec ? [rec, ...rest] : rest
}

/** Every destination, best first, in plain words. With `limit`, the first few and
 *  a control to show the rest. */
export function CandidateTable({ decision, limit }: { decision: Decision; limit?: number }) {
  const all = orderCandidates(decision)
  const [showAll, setShowAll] = useState(false)
  const rows = limit && !showAll ? all.slice(0, limit) : all
  return (
    <div>
      <ol aria-label="Destinations, GH60 recommendation first, then by expected time to definitive care">
        {rows.map((c, i) => {
          const isRec = i === 0 && c.facility_id === decision.recommendation.facility_id
          const isBase = c.facility_id === decision.baseline.facility_id
          const edge = isRec ? 'border-l-chosen bg-chosen/5' : isBase ? 'border-l-baseline' : 'border-l-transparent'
          const missing = c.missing.map(capabilityLabel).join(', ')
          const within = c.expected_definitive_min <= decision.golden_hour_min
          return (
            <li
              key={c.facility_id}
              data-facility={c.facility_id}
              data-role={isRec ? 'recommendation' : isBase ? 'baseline' : undefined}
              data-min={c.expected_definitive_min}
              aria-label={[
                c.facility_name,
                isRec ? 'GH60 recommendation' : '',
                isBase ? 'current practice' : '',
                `arrives ${minutes(c.arrival_min)} min`,
                missing ? `missing ${missing}` : 'covers the required capability set',
                `P(secondary transfer) ${probability(c.p_transfer)}`,
                `definitive care ${minutes(c.expected_definitive_min)} min`,
              ].filter(Boolean).join(', ')}
              className={`border-b border-l-[3px] border-b-rule py-2.5 pl-3 pr-1 ${edge}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className={`min-w-0 text-[14px] leading-snug ${isRec ? 'font-semibold' : 'font-medium'}`}>
                  {c.facility_name}
                  {isBase && <span className="ml-2 align-middle"><Chip>Nearest</Chip></span>}
                </span>
                <span className="inline-flex items-center gap-2 text-[13px]">
                  Treated at <Dur v={c.expected_definitive_min} className="text-[15px] font-semibold" /><VerdictChip within={within} />
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-2">
                <span>Gets there in <Dur v={c.arrival_min} className="text-ink" /></span>
                <span title={`P(secondary transfer) ${probability(c.p_transfer)}`}>
                  <span className="num text-ink">{chance(c.p_transfer)}</span> chance moved again
                </span>
                <CapChips required={decision.required_capability} missing={c.missing} />
              </div>
            </li>
          )
        })}
      </ol>
      {limit !== undefined && all.length > limit && (
        <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}
          className="screen-only mt-3 text-[13px] font-medium underline underline-offset-2">
          {showAll ? `Show top ${limit}` : <>Show all <span className="num">{all.length}</span> hospitals</>}
        </button>
      )}
    </div>
  )
}
