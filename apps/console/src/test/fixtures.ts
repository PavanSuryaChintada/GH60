import raw from '../../../../data/console_snapshot.json?raw'
import { DEMO_CALL, decideKey } from '../api/client'
import type { Decision, Impact, Sensitivity } from '../api/types'

// The committed offline snapshot: real API responses for the seeded state.
export const snap = JSON.parse(raw) as Record<string, unknown>
export const demoDecision = snap[decideKey(DEMO_CALL)] as Decision
export const impact = snap['GET /api/impact'] as Impact
export const sensitivity = snap['GET /api/sensitivity'] as Sensitivity
