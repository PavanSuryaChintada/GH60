import { DEMO_CALL } from '../api/client'
import { useCoverage, useDecision, useFacilities, useImpact, useSensitivity } from '../api/hooks'
import type { Coverage } from '../api/types'
import { DemoBars } from '../components/Answer'
import { ColourKey } from '../components/ColourKey'
import { Icon } from '../components/Icons'
import { Group, REPO, Section, SiteFooter, SiteHeader, StepNo, link, outline, solid, wrap } from '../components/Site'
import { TimelineStrip } from '../components/TimelineStrip'
import { Label, Missing, Num } from '../components/ui'
import { count, hour, km, minutes, percent, share } from '../lib/format'
import { GhcrFigures, SavedFigure } from './Impact'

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

// How 108 works today, from public sources (SOURCES below). No figures: only the flow.
const TODAY = [
  { title: 'You dial 108', body: "The call is free. It goes to the state's 108 Emergency Response Centre: one call centre for the whole state, run for the state government by a contracted operator. Not a hospital, not the police." },
  { title: 'A call-taker answers', body: 'Usually called the Emergency Response Officer. They ask what happened, where, how many are hurt, and whether the person is conscious and breathing. They type it in, and the caller\'s location shows on a map.' },
  { title: 'A dispatch officer sends the ambulance', body: 'They see every ambulance on a GPS map and give the job to the nearest free one.' },
  { title: 'The crew goes', body: 'An emergency medical technician (EMT) and a driver reach the crash, give first aid and load the patient.' },
  { title: 'The patient goes to a nearby hospital', body: 'Usually the nearest one that will admit. Whether it can treat this injury at this hour is not part of that choice, so the patient is often stabilised and moved again, and the golden hour is gone.', gap: true },
]

const ROLES = [
  { real: 'Call-taker and dispatch officer at the 108 centre', account: '108 dispatcher', does: 'Enter the crash is what the call-taker types today. GH60 adds one thing: which hospital to send to, and why. Send ambulance here is still the dispatcher\'s decision.' },
  { real: 'EMT and driver in the ambulance', account: 'Ambulance crew', does: 'Sees where to pick up and where to drive. Presses Patient handed over.' },
  { real: 'Emergency department of the receiving hospital', account: 'Hospital', does: 'Gets the alert before the patient arrives. Presses We are ready. Keeps its own CT and ICU information current.' },
  { real: 'District or state health department, which pays for 108', account: 'Health department', does: 'Watches results, highway gaps and the log of every send.' },
]

const ASKED = [
  { q: 'Who handles the 108 account?', a: "The dispatch officer at the state's 108 Emergency Response Centre, the same person who assigns ambulances today. GH60 tells them which hospital." },
  { q: 'Who takes the call?', a: 'The 108 call-taker, as today. GH60 does not change that.' },
  { q: 'Where does the injury information come from?', a: 'From what the caller describes, which the call-taker already records. GH60 turns it into what the injury needs. It is not a diagnosis.' },
  { q: 'Do ambulances need new equipment?', a: 'No. They already have GPS and a device that receives jobs. The destination arrives there.' },
  { q: 'Who would adopt it?', a: 'The state health department, which contracts and pays for the 108 service.' },
  { q: 'Who chooses the hospital today?', a: 'Mostly whoever is on the call or the crew, by distance and habit. Nothing checks whether that hospital can treat the injury at that hour. That is the gap GH60 fills.' },
]

const SOURCES = [
  { label: 'Evaluation Report, 108 Scheme (EMRI) in Andhra Pradesh, NHSRC', href: 'https://www.nhsrcindia.org/sites/default/files/2021-02/Evaluation_Report_108_Scheme_EMRI_in_Andhra_Pradesh.pdf' },
  { label: 'Andhra Pradesh tender for 108, 104 and the Emergency Response Centre, APMSIDC', href: 'https://apmsidc.ap.nic.in/wingshtml/ftp/T%20No%206%201%20RFP%20for%20108%20104%20and%20ERC%20under%20QCBS%20Model.pdf' },
  { label: '108 tender, AP Commissionerate of Family Welfare', href: 'https://cfw.ap.nic.in/pdf/108%20RFP-%20final%20version.pdf' },
  { label: '108 emergency response service, Vikaspedia (Government of India)', href: 'https://en.vikaspedia.in/viewcontent/health/first-aid/108-emergency-response-service' },
  { label: "EMRI: the caller's location on the response centre's map", href: 'https://www.emri.in/?p=18920' },
  { label: "The operator's account of the 108 flow in Andhra Pradesh, The Hans India", href: 'https://thehansindia.com/business/aurobindo-ems-a-lifeline-for-people-in-medical-emergency-734799' },
  { label: 'Real-time GPS tracking of 108 ambulances, Deccan Herald', href: 'https://www.deccanherald.com/amp/story/india%2Fkarnataka%2Freal-time-tracking-gives-ambulance-services-faster-route-4016052' },
  { label: '108 (emergency telephone number), Wikipedia', href: 'https://en.wikipedia.org/wiki/108_(emergency_telephone_number)' },
  { label: 'Most crash victims reach a first facility within the hour: prospective study, Aligarh (PMC7380813)', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7380813/' },
  { label: 'Many trauma patients arrive as referrals from another facility: level-1 trauma centre, New Delhi (PMC6557059)', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6557059' },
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
        <section aria-label="What the colours mean" className="border-t border-rule">
          <div className={`${wrap} py-6`}><ColourKey row /></div>
        </section>
        <Results />
        <Problem />
        <How />
        <Different />
        <Limits />
        <Architecture />
        <RealLife />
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
            <GhcrFigures impact={i} sensitivity={sens.data} layout="strip" extra={<SavedFigure impact={i} />} />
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
    <Section id="problem" label="The problem" tone="outside" title="The nearest hospital is often the wrong one.">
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
    <Section id="how" label="How it works" tone="chosen" title="From the call to the right bay, in five steps." tint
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
    <Section label="What's different" tone="chosen" title="It chooses the destination, and shows its working.">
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
    <Section id="limits" label="Where it fails" tone="marginal" title="Routing is not a substitute for a trauma centre." tint>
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
            <a href="/console/method?tab=limits" className={link}>Every limit, in full</a>
          </p>
        </div>
      </div>
    </Section>
  )
}

function Architecture() {
  return (
    <Section id="architecture" label="Architecture" tone="chosen" title="One model, imported everywhere."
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

function RealLife() {
  const ext = { target: '_blank', rel: 'noreferrer' }
  return (
    <Section id="real-life" label="Real-life implementation" tone="baseline" title="How a 108 call works today, and where GH60 fits." tint
      lead="GH60 does not replace 108. Nobody new answers the phone: the same people, the same software and the same ambulances, with one better answer about where to drive.">
      <Group label="When someone dials 108 today" tone="baseline">
        <ol className="grid gap-y-8 md:grid-cols-5 md:gap-x-6">
          {TODAY.map((s, n) => (
            <li key={s.title} className={s.gap ? 'border-l-4 border-outside pl-4 md:-ml-4' : ''}>
              <StepNo n={n + 1} tone={s.gap ? 'outside' : 'baseline'} />
              <h3 className="mt-3 text-[16px] font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{s.body}</p>
              {s.gap && <p className="mt-2 text-[14px] font-semibold text-outside">This is the gap GH60 fills.</p>}
            </li>
          ))}
        </ol>
      </Group>

      <div className="mt-14">
        <Group label="Who is who: real life and the GH60 accounts" tone="chosen">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-[14px]">
              <thead>
                <tr className="text-left">
                  <th className="label border-b border-ink py-2 pr-4">In real life</th>
                  <th className="label border-b border-ink py-2 pr-4">GH60 account</th>
                  <th className="label border-b border-ink py-2">What it does in the demo</th>
                </tr>
              </thead>
              <tbody>
                {ROLES.map((r) => (
                  <tr key={r.account}>
                    <td className="border-b border-rule py-3 pr-4 align-top">{r.real}</td>
                    <td className="border-b border-rule py-3 pr-4 align-top font-semibold text-chosen">{r.account}</td>
                    <td className="border-b border-rule py-3 align-top text-ink-2">{r.does}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-[75ch] text-[15px] leading-relaxed">
            <span className="font-semibold">How it plugs in:</span> the 108 centre keeps its people, its software and its ambulances.
            Its software sends GH60 the crash details it already has (where, what time, what the caller said), and GH60 sends back
            the best hospital with the reason. That is one API call. The dispatcher still decides.
          </p>
        </Group>
      </div>

      <div className="mt-14 grid gap-12 md:grid-cols-2">
        <Group label="What is real" tone="within">
          <ul className="grid gap-2 text-[15px]">
            {['The model and its arithmetic, one implementation, tested.', 'The hospital names and the NH-16 corridor.', 'How GH60 plugs into 108: one API call.'].map((t) => (
              <li key={t} className="flex items-start gap-2"><Icon name="check" size={18} className="mt-0.5 text-within" />{t}</li>
            ))}
          </ul>
        </Group>
        <Group label="What is demo" tone="marginal">
          <ul className="grid gap-2 text-[15px]">
            {['The calls are sample crashes, generated from a fixed seed.', 'No real ambulance or hospital is contacted.', 'The accounts exist to show the flow; they are not real security.', 'What each hospital can do is illustrative, not verified.'].map((t) => (
              <li key={t} className="flex items-start gap-2"><Icon name="alert" size={18} className="mt-0.5 text-marginal" />{t}</li>
            ))}
          </ul>
        </Group>
      </div>

      <div className="mt-14">
        <Group label="Questions judges ask about 108" tone="chosen">
          <dl className="grid gap-x-10 gap-y-6 md:grid-cols-2">
            {ASKED.map((x) => (
              <div key={x.q}>
                <dt className="text-[16px] font-semibold">{x.q}</dt>
                <dd className="mt-1 text-[14px] leading-relaxed text-ink-2">{x.a}</dd>
              </div>
            ))}
          </dl>
        </Group>
      </div>

      <div className="mt-14 grid gap-12 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Group label="Sources">
          <ul className="grid gap-2 text-[14px]">
            {SOURCES.map((s) => <li key={s.href}><a href={s.href} {...ext} className={link}>{s.label}</a></li>)}
          </ul>
          <p className="mt-3 text-[13px] text-ink-2">Job titles and operators differ a little by state and year. The flow is the same everywhere: call-taker, dispatch officer, ambulance crew, hospital.</p>
        </Group>
        <Group label="See it live">
          <ul className="grid gap-2 text-[14px]">
            <li><a href="/console" className={link}>The console: sign in with a demo account</a></li>
            <li><a href="/docs" className={link}>The API GH60 would add to the 108 software</a></li>
            <li><a href="/architecture" className={link}>Full technical architecture</a></li>
            <li><a href={REPO} {...ext} className={link}>Source code</a></li>
          </ul>
        </Group>
      </div>
    </Section>
  )
}

function Deployment() {
  return (
    <Section label="Deployment" tone="chosen" title="A panel in the dispatch console, not a new system." tint>
      <ul className="grid gap-y-8 md:grid-cols-3 md:gap-x-10">
        {DEPLOYMENT.map((it) => (
          <li key={it.title} className="border-t-2 border-chosen pt-4">
            <h3 className="text-[17px] font-semibold">{it.title}</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{it.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}
