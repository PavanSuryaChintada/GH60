// Every number on screen goes through one of these. One decimal for minutes,
// percentages and km; two for probabilities. Never rounded for aesthetics:
// 43.1 renders as 43.1, not "about 40". A missing value renders as an em dash.

const DASH = '—'

function fixed(v: number | null | undefined, digits: number): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return DASH
  const s = v.toFixed(digits)
  return s === `-${(0).toFixed(digits)}` ? s.slice(1) : s // no "-0.0"
}

export const minutes = (v: number | null | undefined) => fixed(v, 1)
export const percent = (v: number | null | undefined) => fixed(v, 1)
export const probability = (v: number | null | undefined) => fixed(v, 2)
export const km = (v: number | null | undefined) => fixed(v, 1)
/** Capability weights, 0-1. */
export const weight = (v: number | null | undefined) => fixed(v, 1)
export const count = (v: number | null | undefined) => fixed(v, 0)
/** 0-1 share (occupancy, error rate) as a percentage. */
export const share = (v: number | null | undefined) =>
  v === null || v === undefined ? DASH : fixed(v * 100, 1)
export const hour = (h: number | null | undefined) =>
  h === null || h === undefined ? DASH : `${String(h).padStart(2, '0')}:00`

export const CAPABILITY_LABEL: Record<string, string> = {
  ct: 'CT',
  neurosurgery: 'Neurosurgery',
  orthopaedics: 'Orthopaedics',
  general_surgery: 'General surgery',
  blood_bank: 'Blood bank',
  icu_ventilated: 'Ventilated ICU',
  burns: 'Burns',
}

export const capabilityLabel = (k: string) => CAPABILITY_LABEL[k] ?? k

/** Required capabilities, heaviest first (the order the API uses for `missing`). */
export function byWeight(req: Partial<Record<string, number>>): [string, number][] {
  return Object.entries(req)
    .filter((e): e is [string, number] => e[1] !== undefined)
    .sort((a, b) => b[1] - a[1])
}

export const VEHICLE_LABEL: Record<string, string> = {
  two_wheeler: 'Two-wheeler',
  auto_rickshaw: 'Auto-rickshaw',
  car: 'Car',
  bus: 'Bus',
  truck: 'Truck',
  pedestrian: 'Pedestrian',
}

export const vehicleLabel = (v: string | null | undefined) =>
  v ? (VEHICLE_LABEL[v] ?? v.replace(/_/g, ' ')) : DASH

// Operator screens (Dispatch, Compare, Pre-arrival) speak in whole minutes and
// plain words. Floored, never rounded up: 114.5 reads "1h 54m", not "1h 55m". The
// exact figure stays one hover away, in a title, and in the Why? panel.
export const wholeMin = (v: number) => Math.floor(v + 1e-9)

/** 58.1 → "58 min", 114.5 → "1h 54m". */
export function duration(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return DASH
  const m = wholeMin(v)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

/** A 0-1 probability as a whole percentage: 0.95 → "95%". */
export const chance = (p: number | null | undefined) =>
  p === null || p === undefined || !Number.isFinite(p) ? DASH : `${Math.round(p * 100)}%`

/** Short names for chips. */
export const CAPABILITY_SHORT: Record<string, string> = {
  ct: 'CT',
  neurosurgery: 'Neuro',
  orthopaedics: 'Ortho',
  general_surgery: 'Surgery',
  blood_bank: 'Blood',
  icu_ventilated: 'ICU',
  burns: 'Burns',
}
