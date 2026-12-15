import type { Anchor } from '../api/types'
import { svg } from '../lib/colors'
import { corridorLine, type LonLat } from '../lib/geo'
import { useWidth } from './ui'

export type FacilityFill = 'complete' | 'partial' | 'none'

export interface MapLayers {
  anchors: Anchor[]
  facilities: { id: string; name: string; lon: number; lat: number; fill: FacilityFill }[]
  crash: LonLat | null
  routes: { kind: 'chosen' | 'baseline' | 'transfer'; coords: LonLat[] }[]
  /** right of the point, or above-left of it */
  labels?: { text: string; at: LonLat; place?: 'above-left' }[]
}

const ROUTE = {
  baseline: { stroke: svg('baseline'), dash: '4 3' },
  transfer: { stroke: svg('outside'), dash: '4 3' },
  chosen: { stroke: svg('chosen'), dash: undefined },
} as const

/** The no-tiles fallback: the corridor on a blank canvas with a faint
 *  graticule and the same layers. Also the print version of the map. */
export function CorridorDiagram({ layers, height }: { layers: MapLayers; height?: number }) {
  const [ref, mw, mh] = useWidth<HTMLDivElement>()
  const W = mw || 600
  const H = height ?? (mh || 320)
  const pts: LonLat[] = [
    ...layers.anchors.map((a): LonLat => [a.lon, a.lat]),
    ...layers.facilities.map((f): LonLat => [f.lon, f.lat]),
  ]
  if (pts.length === 0) return <div ref={ref} className="h-full w-full" />

  const lons = pts.map((p) => p[0])
  const lats = pts.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)]
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180) // equirectangular, scaled at mid-latitude
  const pad = 24
  const s = Math.min((W - 2 * pad) / ((x1 - x0) * k || 1), (H - 2 * pad) / (y1 - y0 || 1))
  const ox = (W - (x1 - x0) * k * s) / 2
  const oy = (H - (y1 - y0) * s) / 2
  const px = ([lon, lat]: LonLat) => [ox + (lon - x0) * k * s, oy + (y1 - lat) * s] as const
  const path = (c: LonLat[]) => c.map((p, i) => `${i ? 'L' : 'M'}${px(p).join(' ')}`).join('')

  const grid = 0.1 // degrees
  const glon: number[] = []
  const glat: number[] = []
  for (let g = Math.ceil((x0 - 0.3) / grid) * grid; g <= x1 + 0.3; g += grid) glon.push(g)
  for (let g = Math.ceil((y0 - 0.3) / grid) * grid; g <= y1 + 0.3; g += grid) glat.push(g)

  return (
    <div ref={ref} className="h-full w-full">
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Corridor diagram: corridor, facilities, crash point and routes" className="block h-auto bg-paper">
        <g stroke={svg('rule')} strokeWidth={1}>
          {glon.map((g) => <line key={`x${g}`} x1={px([g, 0])[0]} x2={px([g, 0])[0]} y1={0} y2={H} />)}
          {glat.map((g) => <line key={`y${g}`} y1={px([0, g])[1]} y2={px([0, g])[1]} x1={0} x2={W} />)}
        </g>
        <path d={path(corridorLine(layers.anchors))} fill="none" stroke={svg('ink-3')} strokeWidth={3} strokeLinejoin="round" />
        {(['baseline', 'transfer', 'chosen'] as const).map((kind) =>
          layers.routes.filter((r) => r.kind === kind).map((r, i) => (
            <path key={`${kind}${i}`} data-route={kind} d={path(r.coords)} fill="none"
              stroke={ROUTE[kind].stroke} strokeWidth={2} strokeDasharray={ROUTE[kind].dash} strokeLinejoin="round" />
          )))}
        {layers.facilities.map((f) => {
          const [x, y] = px([f.lon, f.lat])
          const fill = f.fill === 'complete' ? svg('within') : f.fill === 'partial' ? svg('marginal') : svg('paper')
          const stroke = f.fill === 'none' ? svg('ink-3') : fill
          return (
            <rect key={f.id} x={x - 4} y={y - 4} width={8} height={8} fill={fill} stroke={stroke} strokeWidth={1}>
              <title>{f.name}</title>
            </rect>
          )
        })}
        {layers.crash && (() => {
          const [x, y] = px(layers.crash)
          return <rect x={x - 5} y={y - 5} width={10} height={10} fill={svg('outside')} stroke={svg('paper')} strokeWidth={1}><title>Crash</title></rect>
        })()}
        {layers.labels?.map((l) => {
          const [x, y] = px(l.at)
          return <text key={l.text} x={l.place ? x - 7 : x + 8} y={l.place ? y - 7 : y + 4} textAnchor={l.place ? 'end' : 'start'} className="fill-ink-2 text-[11px]">{l.text}</text>
        })}
      </svg>
    </div>
  )
}
