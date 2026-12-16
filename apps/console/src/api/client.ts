import { useSyncExternalStore } from 'react'
import type { Call, CapabilityPatch, PatchResult } from './types'

export const BASE: string = import.meta.env.VITE_API_BASE ?? 'http://localhost:8000'

// The console's default call: the demo case in README section 3. These are INPUTS,
// not figures. tools/build_console_snapshot.py posts the same call, so the
// demo renders offline.
export const DEMO_CALL: Call = {
  corridor_km: 48,
  hour: 2,
  profile: 'head_injury_altered_consciousness',
  rain: false,
  entrapment: false,
}

/** Mirrors decide_key() in tools/build_console_snapshot.py. */
export function decideKey(c: Call): string {
  return `POST /api/decide?corridor_km=${c.corridor_km}&hour=${c.hour}` +
    `&profile=${c.profile}&rain=${c.rain}&entrapment=${c.entrapment}`
}

// ---------------------------------------------------------------- offline flag

let offline = false
const listeners = new Set<() => void>()

function setOffline(v: boolean) {
  if (v === offline) return
  offline = v
  listeners.forEach((l) => l())
}

export function useOffline(): boolean {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l) },
    () => offline,
  )
}

// ---------------------------------------------------------------- snapshot

type Snapshot = Record<string, unknown>
let snapshot: Promise<Snapshot> | null = null

// Every response the console reads, captured from the real API for the seeded
// state by tools/build_console_snapshot.py. Bundled at build time, loaded only
// when the API cannot be reached.
function loadSnapshot(): Promise<Snapshot> {
  snapshot ??= import('../../../../data/console_snapshot.json?raw')
    .then((m) => JSON.parse(m.default) as Snapshot)
  return snapshot
}

// ---------------------------------------------------------------- requests

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

async function request<T>(method: string, path: string, body: unknown, offlineKey: string | null): Promise<T> {
  let res: Response
  let data: unknown
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    })
    // the timeout also covers the body: a stall mid-response is the same failure
    if (res.ok) data = await res.json()
  } catch {
    // Network failure, not an HTTP error: serve the committed snapshot.
    if (offlineKey === null) {
      setOffline(true)
      throw new ApiError(0, 'The API is unreachable. This action needs the live API.')
    }
    const snap = await loadSnapshot()
    setOffline(true)
    if (!(offlineKey in snap)) {
      throw new ApiError(0, 'Not in the offline fixtures. Start the API to compute this case.')
    }
    return snap[offlineKey] as T
  }
  setOffline(false)
  if (!res.ok) {
    let detail = res.statusText
    try { detail = JSON.stringify((await res.json()).detail) } catch { /* keep statusText */ }
    throw new ApiError(res.status, detail)
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path, undefined, 'GET ' + path),
  decide: <T>(c: Call) => request<T>('POST', '/api/decide', c, decideKey(c)),
  patchCapability: (id: string, patch: CapabilityPatch) =>
    request<PatchResult>('PATCH', `/api/facilities/${id}/capability`, patch, null),
  reset: () => request<{ status: string }>('POST', '/api/reset', {}, null),
}
