import type { Call } from '../api/types'
import { DEMO_CALL } from '../api/client'

export function callToSearch(c: Call): string {
  return new URLSearchParams({
    km: String(c.corridor_km),
    hour: String(c.hour),
    profile: c.profile,
    rain: c.rain ? '1' : '0',
    entrapment: c.entrapment ? '1' : '0',
  }).toString()
}

/** Missing parameters fall back to the demo call; out-of-range values are
 *  passed through so the API's 422 says what is wrong. */
export function searchToCall(s: URLSearchParams): Call {
  const num = (k: string, d: number) => (s.has(k) && s.get(k) !== '' ? Number(s.get(k)) : d)
  return {
    corridor_km: num('km', DEMO_CALL.corridor_km),
    hour: num('hour', DEMO_CALL.hour),
    profile: s.get('profile') ?? DEMO_CALL.profile,
    rain: s.has('rain') ? s.get('rain') === '1' : DEMO_CALL.rain,
    entrapment: s.has('entrapment') ? s.get('entrapment') === '1' : DEMO_CALL.entrapment,
  }
}

export const DEMO_SEARCH = callToSearch(DEMO_CALL)

// The case last opened in Dispatch, so Compare and Pre-arrival in the nav
// follow it. Module state: it only steers links.
export const lastCase = {
  compare: `/compare/call?${DEMO_SEARCH}`,
  prearrival: null as string | null,
}

/** Called by the shell on every navigation. */
export function rememberCase(pathname: string, search: string) {
  const m = pathname.match(/^\/(?:incident|compare|prearrival)\/(INC-[^/]+)/)
  if (m) {
    lastCase.compare = `/compare/${m[1]}`
    lastCase.prearrival = `/prearrival/${m[1]}`
  } else if (pathname === '/call' || pathname === '/compare/call' || pathname === '/prearrival/call') {
    lastCase.compare = `/compare/call${search}`
    lastCase.prearrival = `/prearrival/call${search}`
  }
}
