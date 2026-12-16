import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { HELP, type HelpKey } from '../lib/help'

const W = 288

/** A "?" disclosure beside a panel heading. The popover is portalled and fixed
 *  because the Dispatch columns scroll and would clip it. */
export function HelpTip({ k }: { k: HelpKey }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const button = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const h = HELP[k]

  const place = (height: number) => {
    const r = button.current!.getBoundingClientRect()
    let top = r.bottom + 4
    if (top + height > window.innerHeight - 8) top = Math.max(8, r.top - 4 - height) // never off the top
    setPos({ top, left: Math.min(Math.max(8, r.left), window.innerWidth - W - 8) })
  }

  // re-place once the real height is known (160 is the pre-measure estimate)
  useLayoutEffect(() => {
    if (open && pop.current) place(pop.current.offsetHeight)
  }, [open])

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation() // one Escape closes the popover, not a running tour
      setOpen(false)
      button.current?.focus()
    }
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!button.current?.contains(t) && !pop.current?.contains(t)) setOpen(false)
    }
    window.addEventListener('keydown', onKey, { capture: true })
    window.addEventListener('mousedown', onDown)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, { capture: true })
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true })
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, { capture: true })
    }
  }, [open])

  const toggle = () => {
    if (!open) place(160)
    setOpen(!open)
  }

  return (
    <span className="screen-only relative ml-2 inline-flex align-middle normal-case tracking-normal">
      <button
        ref={button}
        type="button"
        aria-label={`What is this: ${h.title}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className="inline-flex h-4 w-4 items-center justify-center border border-rule-strong bg-paper font-sans text-[11px] font-medium leading-none text-ink-2 rounded hover:border-ink hover:text-ink"
      >
        ?
      </button>
      {open && createPortal(
        <div ref={pop} id={id} style={pos}
          className="screen-only fixed z-50 w-[288px] max-w-[calc(100vw-16px)] border border-ink bg-paper p-3 text-left font-sans text-[13px] font-normal normal-case leading-snug tracking-normal text-ink">
          <p className="mb-1 font-medium">{h.title}</p>
          <p className="text-ink-2">{h.body}</p>
        </div>,
        document.body,
      )}
    </span>
  )
}
