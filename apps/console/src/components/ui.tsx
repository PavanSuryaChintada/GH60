import type { ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { HelpKey } from '../lib/help'
import { HelpTip } from './HelpTip'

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

const BADGE = {
  within: 'border-within/40 bg-within/10 text-within',
  outside: 'border-outside/40 bg-outside/10 text-outside',
  marginal: 'border-marginal/40 bg-marginal/10 text-marginal',
  chosen: 'border-chosen/40 bg-chosen/10 text-chosen',
  neutral: 'border-rule-strong bg-surface-2 text-ink-2',
} as const

/** A status in words, tinted by its meaning: never colour alone. */
export function Badge({ tone, children }: { tone: keyof typeof BADGE; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap border px-2 py-0.5 font-cond text-[11px] font-semibold uppercase tracking-[0.04em] rounded ${BADGE[tone]}`}>
      {children}
    </span>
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
