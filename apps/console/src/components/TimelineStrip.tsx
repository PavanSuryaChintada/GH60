import type { Decision, Side } from '../api/types'
import { svg, type Tone } from '../lib/colors'
import { minutes } from '../lib/format'
import { Num, useWidth } from './ui'

const CHAR_PX = 6.1 // Plex Mono at 10px

/** Where each segment starts and how wide it is, as % of the shared scale. */
export function layout(side: Side, scale: number) {
  let t = 0
  return side.timeline.map((s) => {
    const seg = { ...s, start: t, x: (t / scale) * 100, w: (s.min / scale) * 100 }
    t += s.min
    return seg
  })
}

function segTone(key: string, sideTone: Tone): { fill: string; opacity: number } {
  if (key === 'transport' || key === 'leg2') return { fill: svg(sideTone), opacity: 1 }
  if (key === 'stabilise') return { fill: svg('outside'), opacity: 0.12 }
  return { fill: svg('ink-3'), opacity: 1 }
}

interface Row { side: Side; tone: Tone; name: string; dest: string }

/** Both policies on one minute scale, 0 to max(140, longest path), with the
 *  60-minute rule running through both bars. */
export function TimelineStrip({ decision, large = false }: { decision: Decision; large?: boolean }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const g = decision.golden_hour_min
  const { baseline: b, recommendation: r } = decision
  const scale = Math.max(140, b.path_min, r.path_min)
  const nameOf = (id: string | null) => decision.candidates.find((c) => c.facility_id === id)?.facility_name
  const viaTransfer = (s: Side) =>
    s.timeline.some((t) => t.key === 'leg2') ? `${s.facility_name}, then ${nameOf(s.onward_to) ?? '—'}` : s.facility_name
  const rows: Row[] = [
    { side: b, tone: 'baseline', name: 'Current practice', dest: viaTransfer(b) },
    { side: r, tone: 'chosen', name: 'GH60', dest: viaTransfer(r) },
  ]

  const barH = large ? 36 : 18
  const top = large ? 20 : 16
  const pitch = large ? barH + 44 : barH + 20
  const height = top + pitch * 2 - (large ? 8 : 4) + (large ? 18 : 0)
  const ruleX = `${(g / scale) * 100}%`

  const summary = rows.map(({ name, side, dest }) =>
    `${name}: ${dest}, ${minutes(side.path_min)} min along this path`).join('. ')

  return (
    <div className={`grid w-full gap-x-3 ${large ? 'grid-cols-[minmax(0,min(240px,30%))_minmax(0,1fr)_72px]' : 'grid-cols-[minmax(0,148px)_minmax(0,1fr)_72px] md:grid-cols-[292px_minmax(0,1fr)_72px]'}`}>
      {/* 292px: on Dispatch the bars then start under the map's left edge, below the 320px intake */}
      <div className="relative" style={{ height }}>
        {rows.map(({ name, dest }, i) => (
          <div key={name} className="absolute inset-x-0 leading-tight" style={{ top: top + i * pitch + barH / 2 - 14 }}>
            <div className="label">{name}</div>
            <div className={`text-[12px] text-ink-2 ${large ? '' : 'truncate'}`} title={dest}>{dest}</div>
          </div>
        ))}
      </div>

      <div ref={ref} className="min-w-0">
        <svg width="100%" height={height} role="img" aria-label={summary} className="block overflow-visible">
          {rows.map(({ side, tone }, i) => {
            const y = top + i * pitch
            const segs = layout(side, scale)
            const endPct = (side.path_min / scale) * 100
            const within = side.path_min <= g
            const tick = svg(within ? 'within' : 'outside')
            return (
              <g key={tone} data-side={tone}>
                {segs.map((s) => {
                  const { fill, opacity } = segTone(s.key, tone)
                  const px = (s.w / 100) * width
                  const fig = minutes(s.min)
                  const showFig = px >= fig.length * CHAR_PX + 4
                  const showName = large && px >= s.label.length * CHAR_PX + 4
                  return (
                    <g key={s.key}>
                      <rect
                        data-key={s.key}
                        x={`${s.x}%`} y={y} width={`${s.w}%`} height={barH}
                        fill={fill} fillOpacity={opacity}
                        stroke={s.key === 'stabilise' ? svg('outside') : 'none'}
                        strokeOpacity={0.5}
                      />
                      {large && showName && (
                        <text x={`${s.x}%`} dx={2} y={y + barH + 12} className="fill-ink-2 text-[10px]">{s.label}</text>
                      )}
                      {showFig && (
                        <text x={`${s.x}%`} dx={2} y={y + barH + (large ? 24 : 11)} className="num fill-ink-2 text-[10px]">{fig}</text>
                      )}
                    </g>
                  )
                })}
                {/* 1px paper gaps between segments */}
                {segs.slice(1).map((s) => (
                  <line key={s.key} x1={`${s.x}%`} x2={`${s.x}%`} y1={y} y2={y + barH} stroke={svg('paper')} strokeWidth={1} />
                ))}
                {/* arrival at the end of this path: solid tick; filled square
                    inside the hour, hollow outside, so greyscale still reads */}
                <line data-tick x1={`${endPct}%`} x2={`${endPct}%`} y1={y - 3} y2={y + barH + 3} stroke={tick} strokeWidth={2} />
                <rect
                  x={`${endPct}%`} y={y - 9} width={6} height={6} transform="translate(-3 0)"
                  fill={within ? tick : svg('paper')} stroke={tick} strokeWidth={1}
                />
              </g>
            )
          })}
          <line data-rule="60" x1={ruleX} x2={ruleX} y1={top - 4} y2={top + pitch + barH + 4} stroke={svg('outside')} strokeWidth={1} />
          <text x={ruleX} y={top - 6} textAnchor="middle" className="num fill-outside text-[10px]">{minutes(g).replace(/\.0$/, '')}</text>
          {large && [0, 20, 40, 60, 80, 100, 120, 140].filter((m) => m <= scale).map((m) => (
            <text key={m} x={`${(m / scale) * 100}%`} y={height - 2} textAnchor="middle" className="num fill-ink-2 text-[10px]">{m}</text>
          ))}
        </svg>
      </div>

      <div className="relative" style={{ height }}>
        {rows.map(({ side, tone }, i) => (
          <div key={tone} className="absolute right-0 text-right" style={{ top: top + i * pitch + barH / 2 - 9 }}>
            <Num value={minutes(side.path_min)} unit="min" className="text-[13px] font-medium" />
          </div>
        ))}
      </div>
    </div>
  )
}
