import { useSyncExternalStore } from 'react'
import type { Incident } from '../api/types'

/** One press of "Send ambulance here". Every figure in it is copied from the API answer on screen. */
export type Sent = {
  key: string // the case: an incident id, or the search string of a typed-in call
  call: string
  km: number
  hour: number
  injury: string
  facility: string
  treated_min: number
  at: string // ISO time of the press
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

export const recordSent = (s: Omit<Sent, 'at'>) => save([{ ...s, at: new Date().toISOString() }, ...log])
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
