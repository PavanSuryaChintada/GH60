import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { duration, minutes } from '../lib/format'
import type { HelpKey } from '../lib/help'
import { HelpTip } from './HelpTip'
import { Icon, type IconName } from './Icons'

export function Label({ children, as: As = 'h2', className = '' }:
  { children: ReactNode; as?: 'h2' | 'h3' | 'div' | 'span'; className?: string }) {
  return <As className={`label ${className}`}>{children}</As>
}

/** A figure in Plex Mono with its unit set apart, smaller and lighter. */
export function Num({ value, unit, className = '' }:
  { value: string; unit?: string; className?: string }) {
  return (
    <span className="whitespace-nowrap">
      <span className={`num ${className}`}>{value}</span>
      {unit && <span className="unit ml-0.5">{unit}</span>}
    </span>
  )
}

const CHIP = {
  within: ['border-within bg-within text-paper', 'border-within bg-paper text-within'],
  outside: ['border-outside bg-outside text-paper', 'border-outside bg-paper text-outside'],
  marginal: ['border-marginal bg-marginal text-paper', 'border-marginal bg-paper text-marginal'],
  chosen: ['border-chosen bg-chosen text-paper', 'border-chosen bg-paper text-chosen'],
  neutral: ['border-ink bg-ink text-paper', 'border-rule-strong bg-paper text-ink'],
} as const

/** A status in words: 24px, 2px radius, text and state. Solid for what is there
 *  (a capability held, a verdict), outlined for what is not. Never colour alone. */
export function Chip({ tone = 'neutral', solid = false, icon, title, children, ...rest }:
  { tone?: keyof typeof CHIP; solid?: boolean; icon?: IconName; title?: string; children: ReactNode } & { [k: `data-${string}`]: string }) {
  return (
    <span title={title} {...rest}
      className={`inline-flex h-6 items-center gap-1 whitespace-nowrap border px-2 text-[12px] font-medium leading-none rounded ${CHIP[tone][solid ? 0 : 1]}`}>
      {icon && <Icon name={icon} size={13} />}{children}
    </span>
  )
}

/** Minutes for the operator: "58 min" or "1h 54m", floored; the exact figure on hover. */
export function Dur({ v, className = '' }: { v: number; className?: string }) {
  return <span title={`${minutes(v)} min`} className={`num whitespace-nowrap ${className}`}>{duration(v)}</span>
}

/** Opens the evidence under an answer. Closed by default. */
export function WhyButton({ open, onClick, controls, label = 'Why?', ...rest }:
  { open: boolean; onClick: () => void; controls: string; label?: string } & { [k: `data-${string}`]: string }) {
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} onClick={onClick} {...rest}
      className="screen-only inline-flex h-10 items-center gap-2 border border-ink bg-paper px-4 text-[14px] font-semibold text-ink rounded hover:bg-surface-2">
      {open ? 'Hide' : label}<span aria-hidden className={`inline-block transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
    </button>
  )
}

/** Tabs with arrow-key movement. The caller renders the panel for `value`, with
 *  role="tabpanel" and id `${id}-panel`. */
export function Tabs<T extends string>({ id, tabs, value, onChange, label }:
  { id: string; tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const key = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null
    if (n === null) return
    const j = (n + tabs.length) % tabs.length
    onChange(tabs[j].id)
    refs.current[j]?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-rule-strong">
      {tabs.map((t, i) => {
        const on = t.id === value
        return (
          <button key={t.id} ref={(el) => { refs.current[i] = el }} type="button" role="tab" id={`${id}-${t.id}`}
            aria-selected={on} aria-controls={`${id}-panel`} tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)} onKeyDown={(e) => key(e, i)}
            className={`-mb-px whitespace-nowrap border-b-[3px] px-4 py-2.5 text-[14px] ${on ? 'border-ink font-semibold text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}>
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

export function Big({ value, unit, className = '' }:
  { value: string; unit?: string; className?: string }) {
  return (
    <span className="whitespace-nowrap">
      <span className={`num text-[34px] font-medium leading-none ${className}`}>{value}</span>
      {unit && <span className="unit ml-1">{unit}</span>}
    </span>
  )
}

/** A section label over a 1px hairline, content straight on the page. Not a box:
 *  no border around the group, no fill. */
export function Section({ title, help, aside, as = 'h2', children, className = '', ...rest }:
  { title: ReactNode; help?: HelpKey; aside?: ReactNode; as?: 'h2' | 'h3'; children: ReactNode; className?: string }
  & Omit<React.HTMLAttributes<HTMLElement>, 'title'>) {
  return (
    <section className={className} {...rest}>
      <div className="mb-2 flex items-center border-b border-rule pb-1">
        <Label as={as}>{title}</Label>
        {help && <HelpTip k={help} />}
        {aside && <span className="ml-auto">{aside}</span>}
      </div>
      {children}
    </section>
  )
}

export function ScreenTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="title">{children}</h1>
      {sub && <p className="mt-0.5 max-w-[96ch] text-[13px] text-ink-2">{sub}</p>}
    </div>
  )
}

/** Shown in place of data that could not be had. Honest, never blank. */
export function Missing({ error }: { error: unknown }) {
  if (!error) return null
  return <p role="alert" className="text-[13px] text-ink-2">{error instanceof Error ? error.message : String(error)}</p>
}

/** Element size in px, for layout and for deciding whether a label fits.
 *  0 until measured. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size.w, size.h] as const
}
