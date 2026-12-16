import { useConstants, useFacilities, useImpact, useSensitivity } from '../api/hooks'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Facility, Impact, Sensitivity } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { Big, Label, Missing, Num, ScreenTitle, Section, Tabs, useWidth } from '../components/ui'
import { svg } from '../lib/colors'
import { count, minutes, percent, share } from '../lib/format'

export function ImpactScreen() {
  const impact = useImpact()
  const sens = useSensitivity()
  const facilities = useFacilities()
  const constants = useConstants()
  const [params, setParams] = useSearchParams()
  const i = impact.data
  if (!i) return <div className="p-6"><Missing error={impact.error} /></div>
  const severe = i.rows.filter((r) => r.severe)

  const chart = TABS.some((t) => t.id === params.get('chart')) ? params.get('chart') as Chart : 'changes'

  return (
    <div className="print-page p-4 md:p-6">
      <ScreenTitle sub={<>Both policies over the seeded incident set, computed live against current capability values. <span className="num">{count(i.n_incidents)}</span> incidents, <span className="num">{count(i.n_severe)}</span> severe, <span className="num">{count(i.n_stable)}</span> stable.</>}>
        Impact
      </ScreenTitle>

      <section aria-label="Reached care in time" data-tour="ghcr" className="mb-10">
        <div className="mb-4 border-b border-rule pb-2">
          <div className="flex items-center"><h2 className="font-cond text-[20px] font-semibold">Reached care in time</h2><HelpTip k="ghcr" /></div>
          <p className="text-[13px] text-ink-2">Golden Hour Compliance Rate (GHCR), severe cases</p>
        </div>
        <GhcrFigures impact={i} sensitivity={sens.data} layout="strip" extra={<SavedFigure impact={i} />} />
      </section>

      <Tabs id="impact-tabs" label="Impact charts" value={chart} tabs={TABS}
        onChange={(v) => setParams(v === 'changes' ? {} : { chart: v }, { replace: true })} />
      <div role="tabpanel" id="impact-tabs-panel" aria-labelledby={`impact-tabs-${chart}`} className="max-w-[1100px] pt-6">
        {chart === 'changes' && (
          <div className="grid gap-x-12 gap-y-8 xl:grid-cols-2">
            <AgreementGrid impact={i} />
            <Section title="Mean time to definitive care, severe" help="meanTime">
              <dl className="flex flex-wrap gap-x-12 gap-y-3">
                <div>
                  <dt className="text-[13px] text-ink-2">Current practice</dt>
                  <dd><Num value={minutes(i.mean_definitive_baseline_min)} unit="min" className="text-[28px] font-medium text-baseline" /></dd>
                </div>
                <div>
                  <dt className="text-[13px] text-ink-2">GH60</dt>
                  <dd><Num value={minutes(i.mean_definitive_gh60_min)} unit="min" className="text-[28px] font-medium text-chosen" /></dd>
                </div>
              </dl>
            </Section>
          </div>
        )}
        {chart === 'outcomes' && (
          <Section title="Minutes to definitive care, every severe case" help="outcomes">
            {constants.data && <Histogram rows={severe} golden={constants.data.golden_hour_min} />}
          </Section>
        )}
        {chart === 'stale' && (
          <Section title="Reached care in time, as hospital records go out of date" help="sensitivity">
            {sens.data ? <SensitivityChart s={sens.data} n={i.n_severe} /> : <Missing error={sens.error} />}
            {sens.data && <p className="mt-2 text-[13px] text-ink-2">{sens.data.note}</p>}
          </Section>
        )}
        {chart === 'load' && (
          <Section title="Where the severe cases land" help="landing">
            <LoadBars impact={i} facilities={facilities.data?.facilities ?? []} />
          </Section>
        )}
      </div>
      <p className="mt-8 max-w-[1100px] border-l-2 border-marginal bg-surface-2 px-3 py-2 text-[13px]">{i.caveat}</p>
    </div>
  )
}

type Chart = 'changes' | 'outcomes' | 'stale' | 'load'
const TABS: { id: Chart; label: string }[] = [
  { id: 'changes', label: 'Where GH60 sends them' },
  { id: 'outcomes', label: 'Time to treatment' },
  { id: 'stale', label: 'Out-of-date records' },
  { id: 'load', label: 'Hospital load' },
]

/** GHCR for both policies, and directly beneath, GH60 at 30% stale capability
 *  data. The GH60 figure is not rendered without the stale figure: 84% must
 *  never be screenshot without 52%. A test enforces this. `row` sets the three
 *  figures side by side (Home); the guarantee is the same. */
/** Mean minutes saved to definitive care, as a fourth cell of the strip. */
export function SavedFigure({ impact }: { impact: Impact }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="label mt-2">Saved to treatment, on average</dt>
      <dd className="whitespace-nowrap">
        <span aria-hidden className="mb-3 block h-[3px] w-8 bg-chosen" />
        <span className="num text-[40px] font-medium leading-none text-chosen">{minutes(impact.mean_time_saved_min)}</span>
        <span className="ml-1 text-[14px] text-ink-2">min</span>
      </dd>
    </div>
  )
}

/** One square per severe case: blue where GH60 sends the ambulance somewhere else,
 *  grey where it agrees with current practice. Squares come from the API's rows. */
function AgreementGrid({ impact }: { impact: Impact }) {
  const severe = impact.rows.filter((r) => r.severe).sort((a, b) => Number(a.agrees) - Number(b.agrees))
  return (
    <Section title="Where GH60 changes the destination, severe">
      <div role="img" className="grid max-w-[420px] grid-cols-10 gap-1"
        aria-label={`${count(impact.n_severe)} severe cases. GH60 agrees with current practice in ${count(impact.agreement_n)} and changes the destination in the rest.`}>
        {severe.map((r) => (
          <span key={r.incident_id} title={`${r.incident_id}: ${r.agrees ? r.gh60_facility : `${r.baseline_facility} → ${r.gh60_facility}`}`}
            className={`aspect-square ${r.agrees ? 'bg-baseline/60' : 'bg-chosen'}`} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
        <li className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 bg-chosen" />GH60 changes the destination</li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 bg-baseline/60" />Same as current practice</li>
      </ul>
      <p className="mt-3 text-[14px]">
        GH60 agrees with current practice in <Num value={count(impact.agreement_n)} /> of <Num value={count(impact.n_severe)} /> severe
        cases (<Num value={percent(impact.agreement_pct)} unit="%" />). It changes the destination in the rest.
      </p>
    </Section>
  )
}

export function GhcrFigures({ impact, sensitivity, help = false, layout = 'stack', extra }:
  { impact: Impact; sensitivity: Sensitivity | undefined; help?: boolean; layout?: 'stack' | 'row' | 'strip'; extra?: ReactNode }) {
  const stale = sensitivity?.sensitivity.find((r) => Math.abs(r.capability_error_rate - 0.3) < 1e-9)
  // the honesty guarantee: no stale figure, no headline figure
  const base = percent(impact.ghcr_baseline_pct)
  const gh60 = stale ? percent(impact.ghcr_gh60_pct) : '—'
  const staleFig = stale ? percent(stale.ghcr_pct) : '—'
  const staleLabel = <>GH60 when <span className="num">{stale ? share(stale.capability_error_rate) : '—'}</span>% of capability records are stale</>
  const claim = (
    <p className="mt-2 text-[13px] text-ink-2">
      The honest claim is <Num value={base} unit="%" /> to somewhere between{' '}
      <Num value={staleFig} unit="%" /> and <Num value={gh60} unit="%" />.
      Sensitivity is computed on the seeded capability values.
    </p>
  )
  if (layout === 'strip') {
    // the public page's strip: grey current practice, blue GH60, amber stale data
    const fig = (value: string, unit: string, label: ReactNode, text: string, bar: string) => (
      <div className="flex flex-col-reverse">
        <dt className="label mt-2">{label}</dt>
        <dd className="whitespace-nowrap">
          <span aria-hidden className={`mb-3 block h-[3px] w-8 ${bar}`} />
          <span className={`num text-[40px] font-medium leading-none ${text}`}>{value}</span><span className="ml-1 text-[14px] text-ink-2">{unit}</span>
        </dd>
      </div>
    )
    return (
      <div data-testid="ghcr">
        <dl className="strip">
          {fig(base, '%', 'Nearest hospital, today', 'text-baseline', 'bg-baseline')}
          {fig(gh60, '%', 'With GH60', 'text-chosen', 'bg-chosen')}
          {fig(staleFig, '%', <>With GH60, if <span className="num">{stale ? share(stale.capability_error_rate) : '—'}</span>% of hospital records are out of date</>, 'text-marginal', 'bg-marginal')}
          {extra}
        </dl>
        {claim}
      </div>
    )
  }

  if (layout === 'row') {
    const cell = 'md:border-l md:border-rule md:pl-6 md:first:border-l-0 md:first:pl-0'
    return (
      <div data-testid="ghcr">
        <Label as="div" className="mb-2">Golden Hour Compliance Rate, severe</Label>
        <div className="grid gap-y-4 md:grid-cols-3">
          <div className={cell}><div className="text-[13px] text-ink-2">Current practice</div><Big value={base} unit="%" /></div>
          <div className={cell}><div className="text-[13px] text-ink-2">GH60</div><Big value={gh60} unit="%" /></div>
          <div className={cell}><div className="text-[13px] text-ink-2">{staleLabel}</div><Big value={staleFig} unit="%" /></div>
        </div>
        {claim}
      </div>
    )
  }

  return (
    <div data-testid="ghcr">
      <div className="mb-2 flex items-center border-b border-rule pb-1">
        <Label as="h2">Golden Hour Compliance Rate, severe</Label>
        {help && <HelpTip k="ghcr" />}
      </div>
      <div className="flex gap-x-12">
        <div>
          <div className="text-[13px] text-ink-2">Current practice</div>
          <Big value={base} unit="%" />
        </div>
        <div>
          <div className="text-[13px] text-ink-2">GH60</div>
          <Big value={gh60} unit="%" />
        </div>
      </div>
      <div className="mt-3 border-t border-rule-strong pt-2">
        <div className="text-[13px] text-ink-2">{staleLabel}</div>
        <Big value={staleFig} unit="%" />
        {claim}
      </div>
    </div>
  )
}

function Histogram({ rows, golden }: { rows: Impact['rows']; golden: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const W = w || 560
  const maxMin = Math.max(140, ...rows.flatMap((r) => [r.baseline_min, r.gh60_min]))
  const bins = Math.ceil(maxMin / 10)
  const hist = (key: 'baseline_min' | 'gh60_min') => {
    const h = new Array<number>(bins).fill(0)
    rows.forEach((r) => { h[Math.min(bins - 1, Math.floor(r[key] / 10))] += 1 })
    return h
  }
  const series = [
    { name: 'Current practice', h: hist('baseline_min'), tone: svg('baseline') },
    { name: 'GH60', h: hist('gh60_min'), tone: svg('chosen') },
  ]
  const peak = Math.max(...series.flatMap((s) => s.h), 1)
  const m = { l: 120, r: 8 }
  const rowH = 72
  const x = (min: number) => m.l + (min / (bins * 10)) * (W - m.l - m.r)
  const bw = x(10) - x(0)
  return (
    <div ref={ref} className="relative">
      <svg width="100%" viewBox={`0 0 ${W} ${rowH * 2 + 40}`} role="img" className="block h-auto"
        aria-label={`Minutes to definitive care for ${rows.length} severe cases, 10-minute bins, both policies`}>
        {series.map((s, si) => {
          const top = si * (rowH + 12) + 4
          const base = top + rowH
          return (
            <g key={s.name}>
              <rect x={x(golden)} y={top} width={x(bins * 10) - x(golden)} height={rowH} fill={svg('outside')} fillOpacity={0.12} />
              <text x={0} y={top + rowH / 2} className="fill-ink-2 text-[12px]">{s.name}</text>
              {s.h.map((c, b) => c > 0 && (
                <g key={b}>
                  <rect x={x(b * 10) + 1} width={bw - 2} y={base - (c / peak) * (rowH - 14)} height={(c / peak) * (rowH - 14)} fill={s.tone} />
                  <text x={x(b * 10) + bw / 2} y={base - (c / peak) * (rowH - 14) - 2} textAnchor="middle" className="num fill-ink-2 text-[10px]">{c}</text>
                </g>
              ))}
              <line x1={m.l} x2={W - m.r} y1={base} y2={base} stroke={svg('rule-strong')} />
            </g>
          )
        })}
        <line x1={x(golden)} x2={x(golden)} y1={0} y2={rowH * 2 + 16} stroke={svg('outside')} />
        {Array.from({ length: bins / 2 + 1 }, (_, i) => i * 20).filter((t) => t <= bins * 10).map((t) => (
          <text key={t} x={x(t)} y={rowH * 2 + 30} textAnchor="middle" className={`num text-[10px] ${t === golden ? 'fill-outside' : 'fill-ink-2'}`}>{t}</text>
        ))}
      </svg>
      <p className="flex justify-between text-[10px] text-ink-2">
        <span>x: minutes to definitive care, 10-minute bins</span>
        <span className="num">n = {count(rows.length)}</span>
      </p>
    </div>
  )
}

function SensitivityChart({ s, n }: { s: Sensitivity; n: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const W = w || 560
  const H = 200
  const m = { l: 36, r: 24, t: 12, b: 28 }
  const pts = [...s.sensitivity].sort((a, b) => a.capability_error_rate - b.capability_error_rate)
  const xmax = Math.max(...pts.map((p) => p.capability_error_rate))
  const x = (r: number) => m.l + (r / xmax) * (W - m.l - m.r)
  const y = (v: number) => m.t + (1 - v / 100) * (H - m.t - m.b) // from 0: never truncate the axis
  const at30 = pts.find((p) => Math.abs(p.capability_error_rate - 0.3) < 1e-9)
  return (
    <div ref={ref} className="relative">
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" className="block h-auto"
        aria-label={`GHCR against the share of stale capability records: ${pts.map((p) => `${share(p.capability_error_rate)}% stale, ${percent(p.ghcr_pct)}%`).join('; ')}`}>
        <line x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} stroke={svg('rule-strong')} />
        {[0, 50, 100].map((v) => (
          <text key={v} x={m.l - 6} y={y(v) + 3} textAnchor="end" className="num fill-ink-2 text-[10px]">{v}</text>
        ))}
        {pts.map((p) => (
          <text key={p.capability_error_rate} x={x(p.capability_error_rate)} y={H - 12} textAnchor="middle" className="num fill-ink-2 text-[10px]">
            {share(p.capability_error_rate).replace(/\.0$/, '')}
          </text>
        ))}
        <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.capability_error_rate)} ${y(p.ghcr_pct)}`).join('')} fill="none" stroke={svg('chosen')} strokeWidth={1.5} />
        {pts.map((p) => <rect key={p.capability_error_rate} x={x(p.capability_error_rate) - 2} y={y(p.ghcr_pct) - 2} width={4} height={4} fill={svg('chosen')} />)}
        {at30 && (
          <g>
            <line x1={x(0.3)} x2={x(0.3)} y1={y(at30.ghcr_pct) + 4} y2={y(at30.ghcr_pct) + 34} stroke={svg('ink-2')} />
            <text x={x(0.3) + 4} y={y(at30.ghcr_pct) + 34} className="fill-ink text-[11px]">
              realistic — <tspan className="num">{percent(at30.ghcr_pct)}%</tspan>
            </text>
          </g>
        )}
      </svg>
      <p className="flex justify-between text-[10px] text-ink-2">
        <span>x: % of capability records stale · y: GHCR %</span>
        <span className="num">n = {count(n)} severe</span>
      </p>
    </div>
  )
}

function LoadBars({ impact, facilities }: { impact: Impact; facilities: Facility[] }) {
  const b = impact.severe_load_baseline
  const g = impact.severe_load_gh60
  const names = [...new Set([...Object.keys(b), ...Object.keys(g)])]
    .sort((p, q) => Math.max(b[q] ?? 0, g[q] ?? 0) - Math.max(b[p] ?? 0, g[p] ?? 0))
  const peak = Math.max(1, ...names.flatMap((n) => [b[n] ?? 0, g[n] ?? 0]))
  const busiest = [...facilities].sort((p, q) => q.occupancy - p.occupancy)[0]
  return (
    <div>
      <p className="text-[14px]">
        <Num value={count(impact.severe_to_chc_baseline)} /> of <Num value={count(impact.n_severe)} /> severe cases go to a CHC under current practice.
      </p>
      {busiest && (
        <p className="mb-3 text-[14px]">
          <Num value={count(g[busiest.name] ?? 0)} /> of <Num value={count(impact.n_severe)} /> go to {busiest.name}
          {' '}(<Num value={share(busiest.occupancy)} unit="%" /> occupancy, the most congested on the corridor) under GH60.
        </p>
      )}
      <table className="w-full border-collapse text-[12px]">
        <thead className="sr-only"><tr><th>Facility</th><th>Current practice and GH60</th></tr></thead>
        <tbody>
          {names.map((n) => (
            <tr key={n} className="border-b border-rule">
              <th scope="row" className="w-[45%] py-1 pr-3 text-left font-normal md:w-[340px]">{n}</th>
              <td className="py-1">
                {([['Current practice', b[n] ?? 0, 'bg-baseline'], ['GH60', g[n] ?? 0, 'bg-chosen']] as const).map(([who, v, cls]) => (
                  <div key={who} className="flex h-3.5 items-center gap-1" aria-label={`${who}: ${v}`}>
                    <span className={`block h-2.5 ${cls}`} style={{ width: `${(v / peak) * 80}%` }} />
                    <span className="num text-[10px] text-ink-2">{count(v)}</span>
                  </div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 flex justify-between text-[11px] text-ink-2">
        <span>Upper bar: current practice. Lower bar: GH60.</span>
        <span className="num text-[10px]">n = {count(impact.n_severe)}</span>
      </p>
    </div>
  )
}
