import { clock, type Sent } from '../lib/sent'
import { Icon } from './Icons'

const STAGES = [['at', 'Sent'], ['ready_at', 'Hospital ready'], ['handed_at', 'Handed over']] as const

/** Where a sent call is: each stage turns green, with its time, once it is done. */
export function Progress({ s }: { s: Sent }) {
  return (
    <ol aria-label="Progress" className="flex flex-wrap items-center gap-1 text-[12px]">
      {STAGES.map(([k, label]) => {
        const t = s[k]
        return (
          <li key={k} className={`flex h-6 items-center gap-1 border px-1.5 rounded ${t ? 'border-within bg-within font-medium text-paper' : 'border-rule-strong text-ink-2'}`}>
            {t ? <Icon name="check" size={12} /> : <span aria-hidden className="h-2 w-2 border border-current" />}
            {label}{t && <span className="num">{clock(t)}</span>}
            <span className="sr-only">{t ? ', done' : ', not yet'}</span>
          </li>
        )
      })}
    </ol>
  )
}
