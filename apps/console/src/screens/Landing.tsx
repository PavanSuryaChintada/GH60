import { DEMO_CALL } from '../api/client'
import { useCoverage, useDecision, useFacilities, useImpact, useSensitivity } from '../api/hooks'
import type { Coverage, Decision, Side } from '../api/types'
import { Group, Section, SiteFooter, SiteHeader, StepNo, link, outline, solid, wrap } from '../components/Site'
import { TimelineStrip } from '../components/TimelineStrip'
import { Label, Missing, Num } from '../components/ui'
import { count, hour, km, minutes, percent, share } from '../lib/format'
import { VerdictLine } from './Dispatch'
import { GhcrFigures } from './Impact'

// The public page. Every figure on it comes from the API (or the committed snapshot
// when the API is down, said so in the banner); the prose is from the README and
// docs/ARCHITECTURE.md. The console lives under /console, the detail at /architecture.

const MIMS = 'mims-nlm'

const FLOW = [
  { title: 'Call', body: 'The 108 dispatcher enters where on the corridor, the hour, rain, entrapment and what the caller describes.', uses: 'Dispatch screen' },
  { title: 'Derive', body: 'GH60 turns that into the capabilities the injury needs, with a confidence. Never a diagnosis.', uses: 'Injury profiles' },
  { title: 'Score', body: 'For every facility: arrival time, capability match at that hour, and the chance of a secondary transfer.', uses: 'Facility register, road model' },
  { title: 'Rank', body: 'The lowest expected time to definitive care wins. Current practice is shown beside it.', uses: 'The model, gh60_core' },
  { title: 'Notify', body: 'The ambulance is sent, and the receiving trauma bay sees the profile and ETA before it arrives.', uses: 'Pre-arrival screen' },
]

const DIFFERENT = [
  { title: 'Time to treatment, not distance', body: 'GH60 counts the secondary transfer the nearest hospital often forces, and the second journey it costs.' },
  { title: 'A requirement, never a diagnosis', body: 'It derives which capabilities the injury needs, ranks and explains. The dispatcher decides.' },
  { title: 'Capability you can test', body: 'Switch off a CT scanner in the console and watch every incident on the corridor re-decide.' },
]

const DEPLOYMENT = [
  { title: 'Who runs it', body: "The state's 108 emergency service. GH60 is a panel, not a system: it adds a pane to the dispatch console dispatchers already use and hands one answer back. No vehicle hardware." },
  { title: 'What it costs', body: 'The software is not the expense: no licence, and the road graph is OpenStreetMap. The real cost is a physical audit of each facility\'s actual 24×7 capability, district by district.' },
  { title: 'Where the data comes from', body: 'The MoRTH cashless-treatment scheme already keeps an empanelled-hospital list keyed to Health Facility Registry IDs, with Ayushman Bharat PM-JAY hospitals deemed empanelled. GH60 reads that list rather than inventing one.' },
]

const LAYERS = [
  { name: 'Browser', tech: 'React 18 · TypeScript · Vite · Tailwind · TanStack Query · MapLibre GL' },
  { name: 'Hosting', tech: 'Vercel services, or Vite and uvicorn locally' },
  { name: 'API', tech: 'FastAPI · Pydantic v2 · Uvicorn' },
  { name: 'Model', tech: 'gh60_core: pure Python, one implementation', model: true },
  { name: 'Data', tech: 'SQLite · committed JSON fixtures, rebuilt deterministically' },
]

const runs = (c: Coverage) => c.uncovered_runs.map(([a, b]) => `km ${a}–${b}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')
const golden = (c: Coverage) => minutes(c.golden_hour_min).replace(/\.0$/, '')

export function Landing() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main>
        <Hero />
        <Results />
        <Problem />
        <How />
        <Different />
        <Limits />
        <Architecture />
        <Deployment />
      </main>
      <SiteFooter />
    </div>
  )
}

// -------------------------------------------------------------------- sections

function Hero() {
  const demo = useDecision({ kind: 'call', call: DEMO_CALL })
  return (
    <section className={`${wrap} grid items-center gap-12 py-20 md:py-28 xl:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]`}>
      <div>
        <Label as="div" className="!text-chosen">Destination decisions for 108 ambulance dispatch</Label>
        <h1 className="mt-4 max-w-[20ch] font-cond text-[34px] font-semibold leading-[1.1] md:text-[44px]">
          Everyone detects the crash. <span className="text-chosen">GH60 decides</span> which hospital the ambulance should drive to.
        </h1>
        <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-ink-2">
          It ranks every reachable facility by expected time to definitive care, counting the secondary transfer that the
          nearest hospital often forces.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <a href="/console" className={solid}>Open portal</a>
          <a href="/console?tour=1" className={outline}>Take the tour</a>
        </div>
      </div>
      <figure>
        <Label as="div" className="mb-4">
          One call: km <span className="num">{km(DEMO_CALL.corridor_km)}</span>, <span className="num">{hour(DEMO_CALL.hour)}</span>
          {demo.data ? `, ${demo.data.profile_label.toLowerCase()}` : ''}
        </Label>
        {demo.data ? <DemoBars d={demo.data} /> : <Missing error={demo.error} />}
      </figure>
    </section>
  )
}

/** The demo call in four seconds: expected time to definitive care under each policy,
 *  against the golden hour. Green inside it, red outside. */
function DemoBars({ d }: { d: Decision }) {
  const max = Math.max(d.baseline.expected_definitive_min, d.recommendation.expected_definitive_min, d.golden_hour_min) * 1.08
  const at = (v: number) => `${(v / max) * 100}%`
  const bar = (who: string, whoCls: string, s: Side) => (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[14px]"><span className={`font-semibold ${whoCls}`}>{who}</span> <span className="text-ink-2">{s.facility_name}</span></span>
        <Num value={minutes(s.expected_definitive_min)} unit="min" className={`text-[22px] font-medium ${s.within_60 ? 'text-within' : 'text-outside'}`} />
      </div>
      <div className="mt-2 h-4 bg-surface-2">
        <div className={`h-4 ${s.within_60 ? 'bg-within' : 'bg-outside'}`} style={{ width: at(s.expected_definitive_min) }} />
      </div>
      <div className="mt-1 text-[12px] text-ink-2">
        {s.within_60 ? 'Within' : 'Outside'} the golden hour · arrives in <Num value={minutes(s.arrival_min)} unit="min" />
      </div>
    </div>
  )
  return (
    <div>
      <div className="relative space-y-6">
        {bar('Current practice', 'text-baseline', d.baseline)}
        {bar('GH60', 'text-chosen', d.recommendation)}
        {/* the golden hour, drawn across both bars */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ink" style={{ left: at(d.golden_hour_min) }} />
      </div>
      <div className="mt-3 text-[12px] text-ink-2">
        Line: the golden hour, <Num value={count(d.golden_hour_min)} unit="min" />. Bars: expected time to definitive care.
      </div>
      <div className="mt-5 border-t border-rule pt-4"><VerdictLine d={d} /></div>
    </div>
  )
}

function Results() {
  const impact = useImpact()
  const sens = useSensitivity()
  const i = impact.data
  return (
    <section id="results" aria-label="Results" className="scroll-mt-16 border-t border-rule bg-surface">
      <div className={`${wrap} py-14`}>
        <Label as="div" className="mb-6">
          Golden Hour Compliance Rate{i && <>, <span className="num">{count(i.n_severe)}</span> severe incidents on NH-16</>}
        </Label>
        {i ? (
          <>
            <GhcrFigures impact={i} sensitivity={sens.data} layout="strip" extra={
              <div className="flex flex-col-reverse">
                <dt className="label mt-2">Saved to definitive care, on average</dt>
                <dd className="whitespace-nowrap">
                  <span aria-hidden className="mb-3 block h-[3px] w-8 bg-chosen" />
                  <span className="num text-[40px] font-medium leading-none text-chosen">{minutes(i.mean_time_saved_min)}</span>
                  <span className="ml-1 text-[14px] text-ink-2">min</span>
                </dd>
              </div>
            } />
            <p className="mt-1 text-[13px] text-ink-2">
              GH60 agrees with current practice in <Num value={count(i.agreement_n)} /> of <Num value={count(i.n_severe)} /> severe cases.
              It changes the destination in the rest.
            </p>
          </>
        ) : <Missing error={impact.error} />}
      </div>
    </section>
  )
}

function Problem() {
  const impact = useImpact()
  const demo = useDecision({ kind: 'call', call: DEMO_CALL })
  const i = impact.data
  const d = demo.data
  return (
    <Section id="problem" label="The problem" title="The nearest hospital is often the wrong one.">
      <div className="grid gap-12 xl:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div className="max-w-[65ch] space-y-4 text-[16px] leading-relaxed text-ink-2">
          <p>
            The ambulance usually drives to the nearest hospital. That is often a community health centre with no CT scanner,
            no surgeon on duty, no blood bank and no ventilated bed.
          </p>
          <p>The patient is stabilised and moved again, and that second journey eats the golden hour.</p>
          {i && (
            <p className="text-ink">
              On this corridor, <Num value={count(i.severe_to_chc_baseline)} /> of <Num value={count(i.n_severe)} /> severe cases
              go to a CHC under current practice.
            </p>
          )}
        </div>
        <figure>
          <Group label="Where the minutes go, for the same call">
            {d ? <TimelineStrip decision={d} large /> : <Missing error={demo.error} />}
          </Group>
        </figure>
      </div>
    </Section>
  )
}

function How() {
  return (
    <Section id="how" label="How it works" title="From the call to the right bay, in five steps." tint
      lead="One formula decides: expected time to definitive care = (1 − p) × arrival + p × (arrival + stabilise + transfer + handover), where p is the chance of a secondary transfer.">
      <ol className="grid gap-y-10 md:grid-cols-5 md:gap-x-6">
        {FLOW.map((s, n) => (
          <li key={s.title}>
            <div className="flex items-center">
              <StepNo n={n + 1} />
              {n < FLOW.length - 1 && <span aria-hidden className="ml-3 hidden h-px flex-1 bg-chosen/40 md:block" />}
            </div>
            <h3 className="mt-4 text-[17px] font-semibold">{s.title}</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{s.body}</p>
            <p className="mt-3 text-[12px] text-ink-2">Uses: <span className="text-ink-2">{s.uses}</span></p>
          </li>
        ))}
      </ol>
    </Section>
  )
}

function Different() {
  return (
    <Section label="What's different" title="It chooses the destination, and shows its working.">
      <ul className="grid gap-y-8 md:grid-cols-3 md:gap-x-10">
        {DIFFERENT.map((it) => (
          <li key={it.title} className="border-t-2 border-chosen pt-4">
            <h3 className="text-[17px] font-semibold">{it.title}</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{it.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Limits() {
  const sens = useSensitivity()
  const facilities = useFacilities()
  const rain = useCoverage('rain')
  const rainOut = useCoverage('rain', `${MIMS}:ct`)
  const clearOut = useCoverage('clear', `${MIMS}:ct`)
  const mims = facilities.data?.facilities.find((f) => f.id === MIMS)?.name
  const pts = [...(sens.data?.sensitivity ?? [])].sort((a, b) => a.capability_error_rate - b.capability_error_rate)
  return (
    <Section id="limits" label="Where it fails" title="Routing is not a substitute for a trauma centre." tint>
      <div className="grid gap-12 xl:grid-cols-2">
        <Group label="Golden Hour Compliance Rate as capability records go stale">
          {sens.data ? (
            <>
              <ul className="space-y-3">
                {pts.map((p) => {
                  const fresh = p.capability_error_rate === 0
                  const real = Math.abs(p.capability_error_rate - 0.3) < 1e-9
                  return (
                    <li key={p.capability_error_rate} className="grid grid-cols-[112px_minmax(0,1fr)_64px] items-center gap-3 text-[14px]">
                      <span className={real ? 'font-medium' : 'text-ink-2'}>
                        <Num value={share(p.capability_error_rate)} unit="%" /> stale{real ? ', realistic' : ''}
                      </span>
                      <span className="h-3 bg-paper"><span className={`block h-3 ${fresh ? 'bg-chosen' : 'bg-marginal'}`} style={{ width: `${p.ghcr_pct}%` }} /></span>
                      <span className="text-right"><Num value={percent(p.ghcr_pct)} unit="%" className="font-medium" /></span>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-4 max-w-[65ch] text-[14px] leading-relaxed text-ink-2">{sens.data.note}</p>
            </>
          ) : <Missing error={sens.error} />}
        </Group>

        <div className="space-y-6">
          <div className="border-l-2 border-outside bg-outside/5 px-5 py-4">
            <h3 className="text-[16px] font-semibold">The rain gap</h3>
            {rain.data ? (
              <p className="mt-1.5 max-w-[65ch] text-[15px] leading-relaxed">
                In rain, <Num value={count(rain.data.uncovered_km)} unit="km" className="text-outside" /> of the corridor ({runs(rain.data)})
                has no facility that can give definitive care within <Num value={golden(rain.data)} unit="min" />, under any routing.
              </p>
            ) : <Missing error={rain.error} />}
          </div>
          <div className="border-l-2 border-outside bg-outside/5 px-5 py-4">
            <h3 className="text-[16px] font-semibold">A single point of failure</h3>
            {rain.data && rainOut.data && clearOut.data ? (
              <p className="mt-1.5 max-w-[65ch] text-[15px] leading-relaxed">
                The two stretches are separate only because {mims ?? 'one facility'} covers the road between them. With its CT out of
                service they merge into <Num value={count(rainOut.data.uncovered_km)} unit="km" className="text-outside" /> ({runs(rainOut.data)}),
                and clear weather opens a <Num value={count(clearOut.data.uncovered_km)} unit="km" className="text-outside" /> gap ({runs(clearOut.data)}).
              </p>
            ) : <Missing error={rainOut.error ?? clearOut.error} />}
          </div>
          <p className="flex flex-wrap gap-x-6 text-[14px]">
            <a href="/console/corridor?condition=rain" className={link}>See it on the corridor</a>
            <a href="/console/method" className={link}>Every limit, in full</a>
          </p>
        </div>
      </div>
    </Section>
  )
}

function Architecture() {
  return (
    <Section id="architecture" label="Architecture" title="One model, imported everywhere."
      lead="The routing model exists once, in Python. The API imports it, the fixture builder imports it, and both web pages call the API rather than repeating it.">
      <ol className="border-t border-rule">
        {LAYERS.map((l) => (
          <li key={l.name} className={`grid gap-x-8 gap-y-1 border-b border-rule px-4 py-3.5 md:grid-cols-[160px_minmax(0,1fr)] ${l.model ? 'bg-chosen/5' : ''}`}>
            <span className={`font-cond text-[16px] font-semibold ${l.model ? 'text-chosen' : ''}`}>{l.name}</span>
            <span className="text-[14px] text-ink-2">{l.tech}</span>
          </li>
        ))}
      </ol>
      <a href="/architecture" className={`${outline} mt-8`}>Full technical architecture</a>
    </Section>
  )
}

function Deployment() {
  return (
    <Section label="Deployment" title="A panel in the dispatch console, not a new system." tint>
      <ul className="grid gap-y-8 md:grid-cols-3 md:gap-x-10">
        {DEPLOYMENT.map((it) => (
          <li key={it.title} className="border-t border-rule-strong pt-4">
            <h3 className="text-[17px] font-semibold">{it.title}</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{it.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}
