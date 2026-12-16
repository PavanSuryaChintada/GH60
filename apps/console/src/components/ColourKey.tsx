import { MEANING, type Meaning } from '../lib/colors'

const ORDER: Meaning[] = ['chosen', 'baseline', 'within', 'outside', 'marginal']

/** What each colour means, so a first look reads the page right. */
export function ColourKey({ dark = false, row = false, className = '' }: { dark?: boolean; row?: boolean; className?: string }) {
  return (
    <div className={className}>
      <div className={`label mb-2 ${dark ? '!text-rule-strong' : ''}`}>What the colours mean</div>
      <ul className={`grid gap-1.5 leading-snug ${row ? 'gap-x-6 text-[13px] sm:grid-cols-2 lg:grid-cols-5' : 'text-[12px]'} ${dark ? 'text-rule-strong' : 'text-ink-2'}`}>
        {ORDER.map((m) => (
          <li key={m} className="flex items-start gap-2">
            <span aria-hidden className={`mt-0.5 h-3 w-3 shrink-0 ${MEANING[m].bg} ${dark ? 'outline outline-1 outline-paper/30' : ''}`} />
            <span><span className={`font-semibold ${dark ? 'text-paper' : 'text-ink'}`}>{MEANING[m].name}</span> {MEANING[m].word}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
