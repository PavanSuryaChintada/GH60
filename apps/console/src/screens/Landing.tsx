import type { ReactNode } from 'react'
import { DEMO_CALL, useOffline } from '../api/client'
import { useConstants, useCoverage, useDecision, useFacilities, useImpact, useSensitivity } from '../api/hooks'
import type { Coverage } from '../api/types'
import { TimelineStrip } from '../components/TimelineStrip'
import { Label, Missing, Num } from '../components/ui'
import { count, hour, km, minutes, percent, share } from '../lib/format'
import { VerdictLine } from './Dispatch'
import { GhcrFigures } from './Impact'

// The public page. Every figure on it comes from the API (or the committed
// snapshot when the API is down, said so in the banner); the prose is from the
// README and docs/ARCHITECTURE.md. The console itself lives under /console.

const REPO = 'https://github.com/PavanSuryaChintada/GH60'
const MIMS = 'mims-nlm'

const wrap = 'mx-auto max-w-[1200px] px-6 md:px-10'
const solid = 'inline-flex items-center border border-ink bg-ink px-5 py-2.5 text-[14px] font-medium text-paper rounded hover:bg-ink-2'
const outline = 'inline-flex items-center border border-ink bg-paper px-5 py-2.5 text-[14px] font-medium text-ink rounded hover:bg-surface-2'
const link = 'underline underline-offset-2 hover:text-ink'

const STEPS = [
  { title: 'Call', body: 'The dispatcher enters what the caller reports: where on the corridor, the hour, rain, entrapment, and what the caller describes.' },
  { title: 'Derive', body: 'GH60 derives the required capability set from that description, with a confidence: CT, neurosurgery, blood bank, ventilated ICU. Never a diagnosis.' },
  { title: 'Rank', body: 'Every reachable facility is ranked by expected time to definitive care: the drive, plus the chance of a secondary transfer and what it costs.' },
  { title: 'Dispatch', body: 'The dispatcher sends the ambulance. The receiving bay gets a pre-arrival notification with the patient profile and the ETA.' },
]

const DIFFERENT = [
  { title: 'Time to definitive care, not distance', body: 'The clock that matters is when treatment can begin. GH60 counts the secondary transfer that the nearest hospital often forces, and the second journey it costs.' },
  { title: 'A capability requirement, never a diagnosis', body: 'From what the caller describes, GH60 derives which capabilities the injury needs, with a confidence. It ranks and explains. The dispatcher decides.' },
  { title: 'Capability is a parameter you can test', body: 'Every facility record carries its last-verified age. In the console, switch off the CT scanner at a facility and watch every incident on the corridor re-decide.' },
]

const DEPLOYMENT = [
  { title: 'Who runs it', body: "The state's 108 emergency service. GH60 is a panel, not a system: it adds a pane to the dispatch console dispatchers already use and hands one answer back. No vehicle hardware." },
  { title: 'What it costs', body: 'The software is not the expense: no licence, and the road graph is OpenStreetMap. The real cost is a physical audit of each facility\'s actual 24×7 capability, district by district.' },
  { title: 'Where the data comes from', body: 'The MoRTH cashless-treatment scheme already keeps an empanelled-hospital list keyed to Health Facility Registry IDs, with Ayushman Bharat PM-JAY hospitals deemed empanelled. GH60 reads that list rather than inventing one.' },
]

const TEAM = [
  { name: 'Chintada Pavan Surya', role: 'Team lead. Problem framing, routing model, capability and transfer-cost formulation, evidence review.' },
  { name: 'Divya Pyla', role: 'Frontend engineering — dispatch console, corridor coverage and impact screens, map layers.' },
  { name: 'Ramya Sri Pallati', role: 'Data layer — facility capability schema, incident set, validation and tests; design system and limits screen.' },
]

const runs = (c: Coverage) => c.uncovered_runs.map(([a, b]) => `km ${a}–${b}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')
const golden = (c: Coverage) => minutes(c.golden_hour_min).replace(/\.0$/, '')

export function Landing() {
  const offline = useOffline()
  const constants = useConstants()

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 border-b border-rule bg-paper">
        <div className={`${wrap} flex h-16 items-center gap-8`}>
          <a href="/" className="font-cond text-[22px] font-semibold leading-none">GH60</a>
          <nav aria-label="Sections" className="hidden items-center gap-6 text-[14px] text-ink-2 md:flex">
            <a href="#problem" className="hover:text-ink">Problem</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#results" className="hover:text-ink">Results</a>
            <a href="#limits" className="hover:text-ink">Limits</a>
          </nav>
          <a href="/console" className={`${solid} ml-auto !py-2`}>Open portal</a>
        </div>
        {offline && (
          <div role="status" className="label border-t border-rule bg-surface-2 py-1.5 !text-ink">
            <div className={wrap}>OFFLINE — SERVING COMMITTED FIXTURES</div>
          </div>
        )}
      </header>

      <main>
        <Hero />
        <Results />
        <Problem />
        <How />
        <Different />
        <Limits />
        <Deployment />
        <Team />
      </main>

      <footer className="border-t border-rule">
        {/* the provenance banner, as in the console */}
        <div role="note" className="label border-b border-rule-strong bg-surface-2 py-3 !text-marginal">
          <div className={wrap}>{constants.data?.provenance_warning ?? 'Capability values are illustrative.'}</div>
        </div>
        <div className={`${wrap} py-6 text-[13px] text-ink-2`}>
          <a href={REPO} className={link}>github.com/PavanSuryaChintada/GH60</a>
        </div>
      </footer>
    </div>
  )
}

/** A section: full-width hairline above, a label, one focal heading. */
function Section({ id, label, title, children }: { id?: string; label: string; title: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id && `${id}-h`} className="scroll-mt-16 border-t border-rule">
      <div className={`${wrap} py-16 md:py-20`}>
        <Label as="div">{label}</Label>
        <h2 id={id && `${id}-h`} className="mt-3 max-w-[28ch] font-cond text-[28px] font-semibold leading-tight md:text-[32px]">{title}</h2>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  )
}

/** A group inside a section: label, hairline under it, content on the page. */
function Group({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-3 border-b border-rule pb-1.5"><Label as="h3">{label}</Label></div>
      {children}
    </div>
  )
}

/** Short items side by side, 1px rules between, no boxes. */
function Row({ items, numbered = false }: { items: { title: string; body: string }[]; numbered?: boolean }) {
  return (
    <ol className={`grid gap-y-8 md:grid-cols-2 ${items.length === 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
      {items.map((it, i) => (
        <li key={it.title} className="border-t border-rule pt-4 md:pr-6 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0 xl:first:border-l-0 xl:first:pl-0">
          {numbered && <div className="num text-[13px] text-ink-3">{String(i + 1).padStart(2, '0')}</div>}
          <h3 className="mt-1 text-[16px] font-semibold">{it.title}</h3>
          <p className="mt-2 max-w-[65ch] text-[14px] leading-relaxed text-ink-2">{it.body}</p>
        </li>
      ))}
    </ol>
  )
}

// -------------------------------------------------------------------- sections

function Hero() {
  return (
    <section className={`${wrap} py-24 md:py-36`}>
      <h1 className="max-w-[20ch] font-cond text-[34px] font-semibold leading-[1.1] md:text-[44px]">
        Everyone detects the crash. GH60 decides which hospital the ambulance should drive to.
      </h1>
      <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-ink-2">
        It ranks every reachable facility by expected time to definitive care, counting the secondary transfer that the
        nearest hospital often forces.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <a href="/console" className={solid}>Open portal</a>
        <a href="/console?tour=1" className={outline}>Take the tour</a>
      </div>
    </section>
  )
}

function Results() {
  const impact = useImpact()
  const sens = useSensitivity()
  const i = impact.data
  return (
    <section id="results" aria-label="Results" className="scroll-mt-16 border-t border-rule">
      <div className={`${wrap} py-12`}>
        <Label as="div" className="mb-6">
          Golden Hour Compliance Rate{i && <>, <span className="num">{count(i.n_severe)}</span> severe incidents on NH-16</>}
        </Label>
        {i ? (
          <>
            <GhcrFigures impact={i} sensitivity={sens.data} layout="strip" extra={
              <div className="flex flex-col-reverse">
                <dt className="label mt-2">Saved to definitive care, on average</dt>
                <dd className="whitespace-nowrap"><span className="num text-[40px] font-medium leading-none">{minutes(i.mean_time_saved_min)}</span><span className="ml-1 text-[14px] text-ink-3">min</span></dd>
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
      <div className="grid gap-12 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="max-w-[65ch] space-y-4 text-[16px] leading-relaxed text-ink-2">
          <p>
            When someone is critically injured on a highway, the ambulance usually drives to the nearest hospital. The nearest
            hospital is often a community health centre with no CT scanner, no surgeon on duty, no blood bank and no ventilated bed.
          </p>
          <p>
            The patient is stabilised and moved again, and that secondary transfer eats the golden hour. The clock that matters
            is time to definitive care. Nobody is choosing the destination.
          </p>
          {i && (
            <p className="text-ink">
              On this corridor, <Num value={count(i.severe_to_chc_baseline)} /> of <Num value={count(i.n_severe)} /> severe cases
              go to a CHC under current practice.
            </p>
          )}
        </div>
        <figure>
          <Group label={<>The call at km <span className="num">{km(DEMO_CALL.corridor_km)}</span>, <span className="num">{hour(DEMO_CALL.hour)}</span>{d ? `, ${d.profile_label.toLowerCase()}` : ''}</>}>
            {d ? (
              <>
                <TimelineStrip decision={d} large />
                <figcaption className="mt-4"><VerdictLine d={d} /></figcaption>
              </>
            ) : <Missing error={demo.error} />}
          </Group>
        </figure>
      </div>
    </Section>
  )
}

function How() {
  return (
    <Section id="how" label="How it works" title="From the call to the right bay, in four steps.">
      <Row items={STEPS} numbered />
    </Section>
  )
}

function Different() {
  return (
    <Section label="What's different" title="It chooses the destination, and shows its working.">
      <Row items={DIFFERENT} />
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
    <Section id="limits" label="Where it fails" title="Routing is not a substitute for a trauma centre.">
      <div className="grid gap-12 xl:grid-cols-2">
        <Group label="Stale capability data">
          {sens.data ? (
            <>
              <table className="w-full max-w-[480px] border-collapse text-[14px]">
                <thead>
                  <tr className="bg-surface-2">
                    <th scope="col" className="label px-2 py-1.5 text-left">Capability records wrong</th>
                    <th scope="col" className="label px-2 py-1.5 text-right">GHCR, GH60</th>
                    <th scope="col"><span className="sr-only">Note</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pts.map((p) => {
                    const real = Math.abs(p.capability_error_rate - 0.3) < 1e-9
                    return (
                      <tr key={p.capability_error_rate} className={`border-b border-rule ${real ? 'font-medium' : ''}`}>
                        <td className="num px-2 py-1.5">{share(p.capability_error_rate)}<span className="unit ml-0.5">%</span></td>
                        <td className="num px-2 py-1.5 text-right">{percent(p.ghcr_pct)}<span className="unit ml-0.5">%</span></td>
                        <td className="px-2 py-1.5 text-[12px] text-ink-2">{real ? 'realistic' : ''}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="mt-3 max-w-[65ch] text-[14px] leading-relaxed text-ink-2">{sens.data.note}</p>
            </>
          ) : <Missing error={sens.error} />}
        </Group>

        <div className="space-y-10">
          <Group label="The rain gap">
            {rain.data ? (
              <p className="max-w-[65ch] text-[15px] leading-relaxed">
                In rain, <Num value={count(rain.data.uncovered_km)} unit="km" /> of the corridor ({runs(rain.data)}) has no facility that
                can give definitive care within <Num value={golden(rain.data)} unit="min" />, under any routing. Routing cannot close
                this gap; a facility can.
              </p>
            ) : <Missing error={rain.error} />}
          </Group>
          <Group label="A single point of failure">
            {rain.data && rainOut.data && clearOut.data ? (
              <p className="max-w-[65ch] text-[15px] leading-relaxed">
                The two stretches are separate only because {mims ?? 'one facility'} covers the road between them. With its CT out
                of service they merge into <Num value={count(rainOut.data.uncovered_km)} unit="km" /> ({runs(rainOut.data)}), and
                clear weather opens a <Num value={count(clearOut.data.uncovered_km)} unit="km" /> gap ({runs(clearOut.data)}).
              </p>
            ) : <Missing error={rainOut.error ?? clearOut.error} />}
          </Group>
          <p className="flex flex-wrap gap-x-6 text-[14px] text-ink-2">
            <a href="/console/corridor?condition=rain" className={link}>See it on the corridor</a>
            <a href="/console/method" className={link}>Every limit, in full</a>
          </p>
        </div>
      </div>
    </Section>
  )
}

function Deployment() {
  return (
    <Section label="Deployment" title="A panel in the dispatch console, not a new system.">
      <Row items={DEPLOYMENT} />
    </Section>
  )
}

function Team() {
  return (
    <Section label="Team" title="Qtron, RGUKT–IIIT Srikakulam.">
      <ul className="max-w-[880px] border-t border-rule">
        {TEAM.map((m) => (
          <li key={m.name} className="grid gap-x-8 gap-y-1 border-b border-rule py-4 md:grid-cols-[240px_minmax(0,1fr)]">
            <span className="text-[15px] font-semibold">{m.name}</span>
            <span className="text-[14px] text-ink-2">{m.role}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
