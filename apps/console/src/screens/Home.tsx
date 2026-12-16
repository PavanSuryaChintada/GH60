import { Link } from 'react-router-dom'
import { DEMO_CALL } from '../api/client'
import { useCorridor, useDecision, useImpact, useSensitivity } from '../api/hooks'
import { DemoBars } from '../components/Answer'
import { HelpTip } from '../components/HelpTip'
import { Icon, type IconName } from '../components/Icons'
import { useShell } from '../components/Shell'
import { Label, Missing } from '../components/ui'
import { DEMO_SEARCH, lastCase } from '../lib/case'
import { hour, km } from '../lib/format'
import { CallForm } from './Dispatch'
import { GhcrFigures, SavedFigure } from './Impact'

const link = 'underline underline-offset-2 hover:text-ink'
const primary = 'label inline-flex items-center gap-2 border border-chosen bg-chosen px-5 py-2.5 !text-paper rounded hover:border-ink hover:bg-ink'
const secondary = 'label inline-flex items-center border border-rule-strong bg-paper px-5 py-2.5 !text-ink rounded hover:border-ink'

export function Home() {
  const { startTour } = useShell()
  const corridor = useCorridor()
  const demo = useDecision({ kind: 'call', call: DEMO_CALL })
  const impact = useImpact()
  const sens = useSensitivity()
  // the same order as the tour
  const screens: { label: string; to: string; icon: IconName; line: string }[] = [
    { label: 'Dispatch', to: `/call?${DEMO_SEARCH}`, icon: 'ambulance', line: 'Enter a call. GH60 names the hospital and shows every option, best first.' },
    { label: 'Compare', to: lastCase.compare, icon: 'timelines', line: 'The nearest hospital and the GH60 pick, side by side, minute by minute.' },
    { label: 'Corridor coverage', to: '/corridor', icon: 'road', line: 'Where on the highway no hospital can treat in time, and what one broken scanner does.' },
    { label: 'Impact', to: '/impact', icon: 'bars', line: 'Every seeded crash under both policies, with the figure for stale hospital data.' },
    { label: 'Method and limits', to: '/method', icon: 'book', line: 'How the model works, every constant, and where it fails.' },
    { label: 'Pre-arrival', to: lastCase.prearrival ?? '/prearrival', icon: 'bell', line: 'The alert the receiving hospital sees before the ambulance arrives.' },
  ]

  return (
    <div className="print-page mx-auto max-w-[1200px] px-4 pb-12 md:px-10">
      {/* ---------------------------------------------------------------- hero */}
      <section className="grid gap-x-16 gap-y-10 py-10 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:py-14">
        <div data-tour="home-intro" className="flex flex-col justify-center">
          <Label as="div" className="!text-chosen">Start here{corridor.data ? ` · ${corridor.data.name}` : ''}</Label>
          <h1 className="mt-3 max-w-[18ch] font-cond text-[32px] font-semibold leading-[1.08] md:text-[42px]">
            Which hospital should this ambulance drive to?
          </h1>
          <p className="mt-5 max-w-[52ch] text-[16px] leading-relaxed text-ink-2">
            The nearest hospital often cannot treat a serious injury, so the patient is moved again and loses the golden hour.
            GH60 ranks every hospital by when the patient can be fully treated, not by distance.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to={`/call?${DEMO_SEARCH}`} className={primary}>Open the dispatch console <span aria-hidden>→</span></Link>
            <button type="button" onClick={startTour} className={secondary}>Take the tour</button>
          </div>
          <p className="mt-4 text-[13px] text-ink-2">GH60 ranks and explains. The dispatcher decides.</p>
        </div>

        <div data-tour="demo-call" className="self-center border-t-2 border-ink pt-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <div className="flex items-center"><Label as="h2">One call, two answers</Label><HelpTip k="demoCall" /></div>
            {demo.data && (
              <span className="flex items-center gap-1.5 text-[13px] text-ink-2">
                <Icon name="pin" size={14} />NH-16 km <span className="num">{km(DEMO_CALL.corridor_km)}</span> ·
                <Icon name="clock" size={14} /><span className="num">{hour(DEMO_CALL.hour)}</span> · {demo.data.profile_label}
              </span>
            )}
          </div>
          {demo.data ? <DemoBars d={demo.data} /> : <Missing error={demo.error} />}
          {demo.data && (
            <Link to={`/compare/call?${DEMO_SEARCH}`} className={`mt-3 inline-block text-[13px] text-ink-2 ${link}`}>See both timelines</Link>
          )}
        </div>
      </section>

      {/* ---------------------------------------------------------------- results */}
      <section aria-label="Results" className="border-y border-rule py-8">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
          <Label as="h2">Golden Hour Compliance Rate, severe incidents on the corridor</Label>
          <Link to="/impact" className={`text-[13px] text-ink-2 ${link}`}>See the impact screen</Link>
        </div>
        {impact.data
          ? <GhcrFigures impact={impact.data} sensitivity={sens.data} layout="strip" extra={<SavedFigure impact={impact.data} />} />
          : <Missing error={impact.error} />}
      </section>

      {/* ---------------------------------------------------------------- start */}
      <section className="grid gap-x-16 gap-y-10 py-10 xl:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div>
          <h2 className="font-cond text-[20px] font-semibold">Try your own call</h2>
          <p className="mt-1 text-[14px] text-ink-2">Where the crash is, the hour, and what the caller describes.</p>
          <div className="mt-4 border border-rule-strong bg-paper">
            <CallForm current={{ kind: 'call', call: DEMO_CALL }} />
          </div>
        </div>

        <div>
          <h2 className="font-cond text-[20px] font-semibold">The six screens</h2>
          <p className="mt-1 text-[14px] text-ink-2">In the same order as the tour.</p>
          <ol className="mt-4 border-t border-rule">
            {screens.map((s, n) => (
              <li key={s.label} className="border-b border-rule">
                <Link to={s.to} className="group grid grid-cols-[28px_20px_minmax(0,1fr)] items-start gap-x-3 py-3 hover:bg-surface md:grid-cols-[28px_20px_180px_minmax(0,1fr)_auto]">
                  <span className="num flex h-7 w-7 items-center justify-center bg-chosen text-[13px] font-medium text-paper">{n + 1}</span>
                  <Icon name={s.icon} size={20} className="mt-1 text-ink-2" />
                  <span className="mt-0.5 text-[15px] font-semibold group-hover:underline group-hover:underline-offset-2">{s.label}</span>
                  <span className="col-start-3 text-[13px] leading-snug text-ink-2 md:col-start-auto md:mt-1">{s.line}</span>
                  <span aria-hidden className="mt-1 hidden text-ink-2 group-hover:text-ink md:inline">→</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="border-t border-rule pt-6 text-[12px] text-ink-2">
        <p>Proof of concept for the Road Safety Innovation Challenge &amp; Hackathon 2027, IIT Madras.</p>
        <p className="mt-1">Capability values are illustrative and are not verified against the state health directory.</p>
      </footer>
    </div>
  )
}
