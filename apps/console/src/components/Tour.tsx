import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { DEMO_SEARCH } from '../lib/case'
import { HELP, type HelpKey } from '../lib/help'

type Step = { to: string | null; target: string; help: HelpKey }

const D = `/call?${DEMO_SEARCH}`

/** `to: null` stays on the current route. */
export const STEPS: Step[] = [
  { to: '/', target: 'home-intro', help: 'home' },
  { to: '/', target: 'demo-call', help: 'demoCall' },
  { to: D, target: 'call-form', help: 'newCall' },
  { to: D, target: 'answer', help: 'answer' },
  { to: D, target: 'destinations', help: 'destinations' },
  { to: D, target: 'map', help: 'map' },
  { to: D, target: 'timeline', help: 'timeline' },
  { to: `/compare/call?${DEMO_SEARCH}`, target: 'compare', help: 'compare' },
  { to: '/corridor?condition=rain', target: 'corridor-band', help: 'corridorBand' },
  { to: '/corridor?condition=rain', target: 'what-if', help: 'whatIf' },
  { to: '/corridor?condition=rain', target: 'capability', help: 'capabilityControl' },
  { to: '/impact', target: 'ghcr', help: 'ghcr' },
  { to: '/method', target: 'limits', help: 'limits' },
  { to: '/prearrival', target: 'prearrival', help: 'prearrival' },
  { to: null, target: 'provenance', help: 'provenance' },
]

const W = 360
const PAD = 6
// the grey that pauses everything but the part being explained
const dim = 'screen-only fixed z-40 bg-ink/60'
const btn = 'label border px-3 py-1 rounded disabled:!text-ink-3'

export function Tour({ step, onStep, onClose }:
  { step: number | null; onStep: (n: number) => void; onClose: () => void }) {
  const navigate = useNavigate()
  const location = useLocation()
  const titleId = useId()
  const [rect, setRect] = useState<DOMRect | null>(null)
  const [lost, setLost] = useState(false)
  const [size, setSize] = useState({ w: W, h: 0 })
  const card = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)

  // navigate, then find the target: once now, then every 100ms for up to 4s
  useEffect(() => {
    setRect(null)
    setLost(false)
    if (step === null) return
    const s = STEPS[step]
    if (s.to !== null && s.to !== location.pathname + location.search) navigate(s.to)
    let el: Element | null = null
    const measure = () => {
      if (el && !el.isConnected) { el = null; setRect(null) } // the user navigated away mid-step
      if (el) setRect(el.getBoundingClientRect())
    }
    const find = () => {
      el = document.querySelector(`[data-tour="${s.target}"]`)
      if (!el) return
      el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      setLost(false)
      measure()
    }
    const started = Date.now()
    find()
    // keep measuring: content above the target can grow after it is found
    const timer = setInterval(() => {
      if (el) measure()
      else { find(); if (!el && Date.now() - started >= 4000) setLost(true) }
    }, 100)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, { capture: true })
    return () => {
      clearInterval(timer)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, { capture: true })
    }
  }, [step]) // step only: never re-navigate if the user moves elsewhere mid-step

  useEffect(() => { next.current?.focus() }, [step])

  const close = useRef(onClose)
  close.current = onClose
  const open = step !== null
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  useLayoutEffect(() => {
    if (card.current) {
      const next = { w: card.current.offsetWidth, h: card.current.offsetHeight }
      setSize((p) => (p.w === next.w && p.h === next.h ? p : next))
    }
  }, [step, rect, lost])

  if (step === null) return null
  const s = STEPS[step]
  const last = step === STEPS.length - 1
  const help = HELP[s.help]

  const style: CSSProperties = rect && size.h
    ? placeCard(rect, size.w, size.h, window.innerWidth, window.innerHeight)
    : { right: 16, bottom: 16 }

  return createPortal(
    <>
      {rect ? <Spotlight r={rect} /> : <div aria-hidden className={`${dim} inset-0`} />}
      <div ref={card} role="dialog" aria-modal="false" aria-labelledby={titleId} style={style}
        className="screen-only fixed z-50 w-[360px] max-w-[calc(100vw-16px)] border border-ink bg-paper p-4 text-[14px]">
        <div className="flex items-center justify-between border-b border-rule pb-1.5">
          <span className="label">Step <span className="num">{step + 1}</span> of <span className="num">{STEPS.length}</span></span>
          {/* one segment per step, filled up to here */}
          <span aria-hidden className="flex gap-0.5">
            {STEPS.map((_, i) => <span key={i} className={`block h-1.5 w-2 border ${i <= step ? 'border-ink bg-ink' : 'border-rule-strong bg-paper'}`} />)}
          </span>
        </div>
        <h2 id={titleId} className="mt-2 font-cond text-[19px] font-semibold leading-snug">{help.title}</h2>
        <p className="mt-1.5 leading-relaxed text-ink">{help.body}</p>
        {lost && <p className="mt-1 text-[12px] text-ink-2">This part is not on screen right now.</p>}
        <div className="mt-4 flex items-center gap-2">
          <button type="button" className={`${btn} border-rule-strong bg-paper !text-ink hover:bg-surface-2`} disabled={step === 0} onClick={() => onStep(step - 1)}>Back</button>
          <button ref={next} type="button" className={`${btn} border-ink bg-ink !text-paper hover:bg-ink-2`} onClick={() => (last ? onClose() : onStep(step + 1))}>
            {last ? 'Finish' : 'Next'}
          </button>
          <button type="button" className={`${btn} ml-auto border-transparent bg-paper !text-ink-2 underline underline-offset-2 hover:!text-ink`} onClick={onClose}>Close tour</button>
        </div>
      </div>
    </>,
    document.body,
  )
}

/** Four grey panels around the target, so only it stays lit, and a blue outline on it.
 *  The panels take the clicks; the lit part still works. */
function Spotlight({ r }: { r: DOMRect }) {
  const top = r.top - PAD, left = r.left - PAD, w = r.width + 2 * PAD, h = r.height + 2 * PAD
  return (
    <>
      <div aria-hidden className={dim} style={{ top: 0, left: 0, right: 0, height: Math.max(top, 0) }} />
      <div aria-hidden className={dim} style={{ top: top + h, left: 0, right: 0, bottom: 0 }} />
      <div aria-hidden className={dim} style={{ top, left: 0, width: Math.max(left, 0), height: h }} />
      <div aria-hidden className={dim} style={{ top, left: left + w, right: 0, height: h }} />
      <div aria-hidden className="screen-only pointer-events-none fixed z-40 outline outline-2 outline-chosen" style={{ top, left, width: w, height: h }} />
    </>
  )
}

type Edges = { top: number; left: number; right: number; bottom: number }

/** Where the tour card goes. Beside the lit part if it fits there (below, above, right,
 *  left); otherwise wherever it covers the least of it, bottom right on a tie. */
export function placeCard(r: Edges, w: number, h: number, vw: number, vh: number): { top: number; left: number } {
  const GAP = 12, EDGE = 8
  const x = (v: number) => Math.min(Math.max(v, EDGE), vw - w - EDGE)
  const y = (v: number) => Math.min(Math.max(v, EDGE), vh - h - EDGE)
  // only the part of the target that is on screen matters
  const t = { top: Math.max(r.top, 0), left: Math.max(r.left, 0), right: Math.min(r.right, vw), bottom: Math.min(r.bottom, vh) }
  const beside = [
    { top: t.bottom + GAP, left: x(t.left) },
    { top: t.top - GAP - h, left: x(t.left) },
    { top: y(t.top), left: t.right + GAP },
    { top: y(t.top), left: t.left - GAP - w },
  ]
  const fits = (o: { top: number; left: number }) => o.top >= EDGE && o.left >= EDGE && o.top + h <= vh - EDGE && o.left + w <= vw - EDGE
  const found = beside.find(fits)
  if (found) return found
  const covered = (o: { top: number; left: number }) =>
    Math.max(0, Math.min(o.left + w, t.right) - Math.max(o.left, t.left)) * Math.max(0, Math.min(o.top + h, t.bottom) - Math.max(o.top, t.top))
  const spots = [
    { top: y(vh), left: x(vw) }, { top: y(vh), left: EDGE }, { top: EDGE, left: x(vw) }, { top: EDGE, left: EDGE },
    ...beside.map((o) => ({ top: y(o.top), left: x(o.left) })),
  ]
  return spots.reduce((best, o) => (covered(o) < covered(best) ? o : best))
}
