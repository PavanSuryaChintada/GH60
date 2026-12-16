import type { ReactNode } from 'react'
import { useOffline } from '../api/client'
import { useConstants } from '../api/hooks'
import { MEANING, type Meaning } from '../lib/colors'
import { Icon } from './Icons'
import { Label } from './ui'

// Chrome shared by the public pages, / and /architecture. The console has its own Shell.
// Colour keeps its meaning here too: blue is GH60 and its choice, grey is current practice,
// green and red are inside and outside the golden hour, amber is stale data.

export const REPO = 'https://github.com/PavanSuryaChintada/GH60'
export const wrap = 'mx-auto max-w-[1200px] px-6 md:px-10'
export const solid = 'inline-flex items-center border border-chosen bg-chosen px-5 py-2.5 text-[14px] font-medium !text-paper rounded hover:bg-ink hover:border-ink'
export const outline = 'inline-flex items-center border border-chosen bg-paper px-5 py-2.5 text-[14px] font-medium text-chosen rounded hover:bg-chosen/5'
export const link = 'text-chosen underline underline-offset-2 hover:text-ink'

const NAV = [
  { href: '/#problem', label: 'Problem' },
  { href: '/#how', label: 'How it works' },
  { href: '/#real-life', label: 'Real life' },
  { href: '/#results', label: 'Results' },
  { href: '/#limits', label: 'Limits' },
  { href: '/architecture', label: 'Architecture' },
]

export function SiteHeader({ current }: { current?: string }) {
  const offline = useOffline()
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper">
      <div className={`${wrap} flex h-16 items-center gap-8`}>
        <a href="/" className="flex items-center gap-2 font-cond text-[22px] font-semibold leading-none">
          <span aria-hidden className="inline-block h-3.5 w-3.5 bg-chosen" />GH60
        </a>
        <nav aria-label="Site" className="hidden items-center gap-6 text-[14px] text-ink-2 md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} aria-current={n.href === current ? 'page' : undefined}
              className={n.href === current ? 'font-medium text-chosen' : 'hover:text-ink'}>{n.label}</a>
          ))}
        </nav>
        <a href="/console" className={`${solid} ml-auto !py-2`}>Open portal</a>
      </div>
      {offline && (
        <div role="status" className="label border-t border-rule bg-surface-2 py-1.5 !text-ink">
          <div className={wrap}>OFFLINE — SERVING COMMITTED FIXTURES</div>
        </div>
      )}
    </header>
  )
}

export function SiteFooter() {
  const constants = useConstants()
  return (
    <footer className="border-t border-rule">
      {/* the provenance banner, as in the console */}
      <div role="note" className="label border-b border-rule-strong bg-surface-2 py-3 !text-marginal">
        <div className={wrap}>{constants.data?.provenance_warning ?? 'Capability values are illustrative.'}</div>
      </div>
      <div className={`${wrap} flex flex-wrap gap-x-6 gap-y-2 py-6 text-[13px] text-ink-2`}>
        <a href={REPO} className={link}>github.com/PavanSuryaChintada/GH60</a>
        <a href="/architecture" className={link}>Architecture</a>
        <a href="/console" className={link}>Console</a>
      </div>
    </footer>
  )
}

/** A section: full-width hairline above, a label, one focal heading, an optional lead. */
/** A page section. `tone` colours its top edge and label by what the section is about (the colour key). */
export function Section({ id, label, title, lead, tint = false, tone, children }:
  { id?: string; label: string; title: ReactNode; lead?: ReactNode; tint?: boolean; tone?: Meaning; children: ReactNode }) {
  const m = tone && MEANING[tone]
  return (
    <section id={id} aria-labelledby={id && `${id}-h`} className={`scroll-mt-16 ${m ? `border-t-4 ${m.border}` : 'border-t border-rule'} ${tint ? 'bg-surface' : ''}`}>
      <div className={`${wrap} py-16 md:py-20`}>
        <Label as="div" className={`flex items-center gap-2 ${m?.text ?? ''}`}>
          {m && <span aria-hidden className={`h-2.5 w-2.5 ${m.bg}`} />}{label}
        </Label>
        <h2 id={id && `${id}-h`} className="mt-3 max-w-[30ch] font-cond text-[28px] font-semibold leading-tight md:text-[32px]">{title}</h2>
        {lead && <p className="mt-3 max-w-[65ch] text-[16px] leading-relaxed text-ink-2">{lead}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  )
}

/** A group inside a section: label, hairline under it (in the tone's colour, if it has one), content on the page. */
export function Group({ label, tone, children }: { label: ReactNode; tone?: Meaning; children: ReactNode }) {
  const m = tone && MEANING[tone]
  return (
    <div>
      <div className={`mb-4 pb-1.5 ${m ? `border-b-2 ${m.border}` : 'border-b border-rule'}`}><Label as="h3">{label}</Label></div>
      {children}
    </div>
  )
}

/** A step number, GH60 blue unless a tone says otherwise; a done step turns green with a tick. */
export function StepNo({ n, done = false, tone = 'chosen' }: { n: number; done?: boolean; tone?: Meaning }) {
  return (
    <span className={`num inline-flex h-7 w-7 shrink-0 items-center justify-center text-[13px] font-medium text-paper rounded ${done ? 'bg-within' : MEANING[tone].bg}`}>
      {done ? <><Icon name="check" size={16} /><span className="sr-only">Step {n}, done</span></> : n}
    </span>
  )
}
