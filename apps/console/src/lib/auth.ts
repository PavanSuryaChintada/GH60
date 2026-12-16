import { useSyncExternalStore } from 'react'
import { DEMO_SEARCH } from './case'

export type Role = 'dispatcher' | 'crew' | 'hospital' | 'health'
export type Account = { user: string; password: string; role: Role; title: string; does: string; facility?: string }

// shortcut: demo accounts, passwords shown on the sign-in page so a judge can switch roles in one
// click. Nothing here is secret and nothing is protected; a pilot signs in through the state's login.
export const ACCOUNTS: Account[] = [
  { user: 'dispatcher', password: 'gh60-108', role: 'dispatcher', title: '108 dispatcher', does: 'Takes the call and sends the ambulance.' },
  { user: 'crew', password: 'gh60-crew', role: 'crew', title: 'Ambulance crew', does: 'Sees where to drive, hands the patient over.' },
  { user: 'mims', password: 'gh60-mims', role: 'hospital', facility: 'mims-nlm', title: 'Hospital', does: 'Gets the alert, gets ready, keeps its data current.' },
  { user: 'rims', password: 'gh60-rims', role: 'hospital', facility: 'rims-skl', title: 'Hospital', does: 'Gets the alert, gets ready, keeps its data current.' },
  { user: 'health', password: 'gh60-dept', role: 'health', title: 'Health department', does: 'Watches results, highway gaps and every send.' },
]

/** Where each role lands after signing in. */
export const HOME: Record<Role, string> = {
  dispatcher: `/call?${DEMO_SEARCH}`,
  crew: '/jobs',
  hospital: '/incoming',
  health: '/impact',
}

// sessionStorage, not localStorage: each browser tab can be a different account, side by side
const KEY = 'gh60.user'
const subs = new Set<() => void>()
const stored = () => { try { return sessionStorage.getItem(KEY) } catch { return null } }
let current: Account | null = ACCOUNTS.find((a) => a.user === stored()) ?? null

function set(a: Account | null) {
  current = a
  try { if (a) sessionStorage.setItem(KEY, a.user); else sessionStorage.removeItem(KEY) } catch { /* blocked: lasts this page */ }
  subs.forEach((f) => f())
}

export function signIn(user: string, password: string): Account | null {
  const a = ACCOUNTS.find((x) => x.user === user.trim().toLowerCase() && x.password === password) ?? null
  if (a) set(a)
  return a
}
export const signOut = () => set(null)
export const useAccount = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => current)
