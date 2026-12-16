import { useSyncExternalStore } from 'react'
import type { Incident } from '../api/types'

/** One press of "Send ambulance here", and what happened next. Every figure in it is
 *  copied from the API answer on screen; the times are when someone pressed a button. */
export type Sent = {
  key: string // the case: an incident id, or the search string of a typed-in call
  call: string
  km: number
  hour: number
  injury: string
  facility: string
  facility_id: string
  eta_min: number
  treated_min: number
  at: string // sent by the dispatcher
  ready_at?: string // the hospital said it is ready
  handed_at?: string // the crew handed the patient over
}

// shortcut: the dispatch log lives in this browser (localStorage), so it works offline and on
// Vercel's per-instance SQLite; a pilot writes it to the prearrival_notice table in schema.sql.
const KEY = 'gh60.sent'
const subs = new Set<() => void>()
let log: Sent[] = load()

function load(): Sent[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Sent[] } catch { return [] }
}

function save(next: Sent[]) {
  log = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage blocked: the log lasts this visit */ }
  subs.forEach((f) => f())
}

// another tab (another account) changed the log: show it here too
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY) { log = load(); subs.forEach((f) => f()) } })
}

const now = () => new Date().toISOString()
export const sentId = (s: Sent) => `${s.key}@${s.at}`
const update = (id: string, patch: Partial<Sent>) => save(log.map((s) => (sentId(s) === id ? { ...s, ...patch } : s)))

export const recordSent = (s: Omit<Sent, 'at'>) => save([{ ...s, at: now() }, ...log])
export const markReady = (id: string) => update(id, { ready_at: now() })
export const markHanded = (id: string) => update(id, { handed_at: now() })
export const clearSent = () => save([])

/** Newest first. A call sent twice is listed twice: it is a log. */
export const useSent = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => log)

/** The latest send for a case, if any. */
export const sentFor = (entries: Sent[], key: string) => entries.find((s) => s.key === key)

/** Sample calls with no ambulance yet, serious ones first. */
export const waitingCalls = (all: Incident[], entries: Sent[]) =>
  all.filter((i) => !sentFor(entries, i.id)).sort((a, b) => Number(b.severe) - Number(a.severe))

export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const stamp = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Where a log entry opens: its sample call, or the typed-in call it came from. */
export const caseLink = (key: string) => (key.startsWith('INC-') ? `/incident/${key}` : `/call?${key}`)
export const alertLink = (key: string) => (key.startsWith('INC-') ? `/prearrival/${key}` : `/prearrival/call?${key}`)
