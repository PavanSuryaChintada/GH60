import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useIncidents } from '../api/hooks'
import { hour, km } from '../lib/format'
import { caseLink, clock, useSent, waitingCalls } from '../lib/sent'
import { Icon } from './Icons'
import { Tabs } from './ui'

/** The bell in the top bar: sample calls still waiting for an ambulance, and the ones sent.
 *  No timers and no pop-ups: the calls are the seeded set, and they wait until you act. */
export function CallsMenu() {
  const incidents = useIncidents()
  const log = useSent()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'waiting' | 'sent'>('waiting')
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', esc) }
  }, [open])

  const waiting = waitingCalls(incidents.data ?? [], log)
  const go = (to: string) => { setOpen(false); navigate(to) }
  const row = 'block w-full border-b border-rule px-4 py-2 text-left hover:bg-surface-2'

  return (
    <div ref={box} className="screen-only relative">
      <button ref={button} type="button" aria-expanded={open} aria-controls="calls-panel" onClick={() => setOpen(!open)}
        className="label flex items-center gap-1.5 border border-paper/40 px-2.5 py-1 !text-paper rounded hover:bg-paper/10">
        <Icon name="bell" size={14} />Calls
        {incidents.data && <span className="num bg-paper px-1.5 !text-ink rounded" aria-label={`${waiting.length} waiting`}>{waiting.length}</span>}
      </button>
      {open && (
        <div id="calls-panel" role="region" aria-label="Calls"
          className="absolute left-0 top-full z-50 mt-2 w-[min(380px,calc(100vw-2rem))] border border-ink bg-paper text-[13px] normal-case tracking-normal text-ink">
          <Tabs id="calls-tabs" label="Calls" value={tab} onChange={setTab}
            tabs={[{ id: 'waiting', label: <>Waiting <span className="num">{waiting.length}</span></> }, { id: 'sent', label: <>Sent <span className="num">{log.length}</span></> }]} />
          <ul id="calls-tabs-panel" className="max-h-[360px] overflow-auto">
            {tab === 'waiting' && (waiting.length ? waiting.map((i) => (
              <li key={i.id}>
                <button type="button" className={row} onClick={() => go(`/incident/${i.id}`)}>
                  <span className="flex items-center justify-between"><span className="num font-semibold">{i.id}</span><span>{i.severe ? 'Serious' : 'Minor'}</span></span>
                  <span className="block text-[12px] text-ink-2">km <span className="num">{km(i.corridor_km)}</span>, <span className="num">{hour(i.hour)}</span>{i.rain ? ', rain' : ''}. {i.profile_label}</span>
                </button>
              </li>
            )) : <li className="px-4 py-3 text-ink-2">Every call has an ambulance.</li>)}
            {tab === 'sent' && (log.length ? log.map((s) => (
              <li key={s.at + s.key}>
                <button type="button" className={row} onClick={() => go(caseLink(s.key))}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="num font-semibold">{s.call}</span>
                    <span className="flex items-center gap-1 text-within"><Icon name="check" size={14} />Sent <span className="num">{clock(s.at)}</span></span>
                  </span>
                  <span className="block text-[12px] text-ink-2">To {s.facility}</span>
                </button>
              </li>
            )) : <li className="px-4 py-3 text-ink-2">Nothing sent yet. Open a waiting call and press Send ambulance here.</li>)}
          </ul>
          <div className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="text-[12px] text-ink-2">Sample calls. No real ambulance is contacted.</span>
            <button type="button" className="whitespace-nowrap font-semibold underline underline-offset-2" onClick={() => go('/log')}>Open the log</button>
          </div>
        </div>
      )}
    </div>
  )
}
