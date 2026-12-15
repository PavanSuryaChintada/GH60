import { useRef, useState, type KeyboardEvent } from 'react'
import type { Candidate, Decision } from '../api/types'
import { definitiveTone } from '../lib/colors'
import { capabilityLabel, minutes, probability } from '../lib/format'
import { SegmentBar } from './SegmentBar'

const TONE_TEXT = { within: 'text-within', marginal: 'text-marginal', outside: 'text-outside' } as Record<string, string>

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

export function CandidateTable({ decision }: { decision: Decision }) {
  const rows = orderCandidates(decision)
  const [active, setActive] = useState(0)
  const refs = useRef<(HTMLTableRowElement | null)[]>([])

  const move = (e: KeyboardEvent, i: number) => {
    const next = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1
      : e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : null
    if (next === null) return
    e.preventDefault()
    const n = Math.max(0, Math.min(rows.length - 1, next))
    setActive(n)
    refs.current[n]?.focus()
  }

  return (
    <table className="w-full table-fixed border-collapse text-[13px]">
      <caption className="sr-only">
        Candidate destinations, GH60 recommendation first, then by expected time to definitive care
      </caption>
      <colgroup>
        <col className="w-3" />
        <col />
        <col className="w-[44px]" />
        <col className="w-[56px]" />
        <col className="w-[50px]" />
        <col className="w-[68px]" />
      </colgroup>
      <thead>
        <tr className="bg-surface-2 text-left">
          <th scope="col"><span className="sr-only">Current practice</span></th>
          <th scope="col" className="label px-1 py-1.5 !tracking-normal">Facility</th>
          <th scope="col" className="label px-1 py-1.5 text-right !tracking-normal">Arrive</th>
          <th scope="col" className="label px-1 py-1.5 !tracking-normal">Match</th>
          <th scope="col" className="label px-1 py-1.5 text-right !tracking-normal">P(xfer)</th>
          <th scope="col" className="label px-1 py-1.5 text-right !tracking-normal">Definitive</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((c, i) => {
          const isRec = i === 0 && c.facility_id === decision.recommendation.facility_id
          const isBase = c.facility_id === decision.baseline.facility_id
          const border = isRec ? 'border-l-2 border-l-chosen bg-surface-2'
            : isBase ? 'border-l-2 border-l-baseline' : 'border-l-2 border-l-transparent'
          const missing = c.missing.map(capabilityLabel).join(', ')
          return (
            <tr
              key={c.facility_id}
              ref={(el) => { refs.current[i] = el }}
              tabIndex={i === active ? 0 : -1}
              onFocus={() => setActive(i)}
              onKeyDown={(e) => move(e, i)}
              data-facility={c.facility_id}
              data-role={isRec ? 'recommendation' : isBase ? 'baseline' : undefined}
              aria-label={[
                c.facility_name,
                isRec ? 'GH60 recommendation' : '',
                isBase ? 'current practice' : '',
                `arrives ${minutes(c.arrival_min)} min`,
                missing ? `missing ${missing}` : 'covers the required capability set',
                `P(secondary transfer) ${probability(c.p_transfer)}`,
                `definitive care ${minutes(c.expected_definitive_min)} min`,
              ].filter(Boolean).join(', ')}
              className={`h-[34px] border-b border-rule ${border}`}
            >
              <td className="pl-0.5 text-center text-baseline" aria-hidden>{isBase ? '—' : ''}</td>
              <td className={`px-1 text-[12px] leading-tight ${isRec ? 'font-medium' : ''}`} title={c.facility_name}>
                <span className="line-clamp-2">{c.facility_name}</span>
              </td>
              <td className="num px-1 text-right">{minutes(c.arrival_min)}</td>
              <td className="px-1"><SegmentBar required={decision.required_capability} missing={c.missing} /></td>
              <td className="num px-1 text-right text-ink-2">{probability(c.p_transfer)}</td>
              <td className={`num px-1 text-right font-medium ${TONE_TEXT[definitiveTone(c.expected_definitive_min, decision.golden_hour_min)]}`}>
                {minutes(c.expected_definitive_min)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
