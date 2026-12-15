// Map drawing geometry only. No times, no distances shown to the user: the
// model's arithmetic stays in packages/gh60_core.
import type { Anchor } from '../api/types'

export type LonLat = [number, number]

/** Position at a corridor km marker, linear between anchors
 *  (same rule as point_at_km in tools/build_fixtures.py). */
export function pointAtKm(anchors: Anchor[], km: number): LonLat {
  const a = [...anchors].sort((x, y) => x.km - y.km)
  if (a.length === 0) return [0, 0]
  const k = Math.max(a[0].km, Math.min(a[a.length - 1].km, km))
  for (let i = 1; i < a.length; i++) {
    if (k <= a[i].km) {
      const span = a[i].km - a[i - 1].km
      const t = span === 0 ? 0 : (k - a[i - 1].km) / span
      return [
        a[i - 1].lon + (a[i].lon - a[i - 1].lon) * t,
        a[i - 1].lat + (a[i].lat - a[i - 1].lat) * t,
      ]
    }
  }
  return [a[a.length - 1].lon, a[a.length - 1].lat]
}

export interface Place { lon: number; lat: number; km: number }

/** A drawable route: along the corridor between two km markers, then off it
 *  to the destination. Illustrative alignment, like the corridor itself. */
export function routePath(anchors: Anchor[], from: Place, to: Place): LonLat[] {
  const lo = Math.min(from.km, to.km)
  const hi = Math.max(from.km, to.km)
  const between = [...anchors]
    .filter((a) => a.km > lo && a.km < hi)
    .sort((x, y) => (from.km <= to.km ? x.km - y.km : y.km - x.km))
    .map((a): LonLat => [a.lon, a.lat])
  return [[from.lon, from.lat], ...between, pointAtKm(anchors, to.km), [to.lon, to.lat]]
}

export function corridorLine(anchors: Anchor[]): LonLat[] {
  return [...anchors].sort((x, y) => x.km - y.km).map((a) => [a.lon, a.lat])
}
