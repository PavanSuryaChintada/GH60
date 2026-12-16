import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DEMO_CALL } from '../api/client'
import { useCoverage, useDecision, useFacilities, useImpact, useProfiles, useSensitivity } from '../api/hooks'
import type { Coverage } from '../api/types'
import { ColourKey } from '../components/ColourKey'
import { REPO } from '../components/Site'
import { MEANING, type Meaning } from '../lib/colors'
import { ScreenTitle } from '../components/ui'
import { DEMO_SEARCH } from '../lib/case'
import { capabilityLabel, count, hour, minutes, percent, share } from '../lib/format'
import { nearest } from '../lib/verdict'

const N = ({ children }: { children: ReactNode }) => <span className="num font-semibold">{children}</span>
const runs = (c?: Coverage) => c ? c.uncovered_runs.map(([a, b]) => `km ${a}–${b}`).join(', ').replace(/, (?=[^,]*$)/, ' and ') : '—'

type Q = { q: string; tone: Meaning; a: ReactNode; see?: { label: string; to: string; external?: boolean } }

// what each colour tag says, beside the colour (colour never without the words)
const TAG: Record<Meaning, string> = { outside: 'The problem', chosen: 'What GH60 does', marginal: 'Careful', within: 'It holds up', baseline: 'Today' }

/** The questions a jury asks, answered in plain words. Every figure is read from the API. */
export function QuestionsScreen() {
  const impact = useImpact().data
  const sens = useSensitivity().data
  const rain = useCoverage('rain').data
  const ctOut = useCoverage('rain', 'mims-nlm:ct').data
  const demo = useDecision({ kind: 'call', call: DEMO_CALL }).data
  const facs = useFacilities().data?.facilities
  const profiles = useProfiles().data

  // 84% never without 52%: no stale figure, no GH60 figure (the same guard as GhcrFigures)
  const stale = sens?.sensitivity.find((r) => Math.abs(r.capability_error_rate - 0.3) < 1e-9)
  const gh60 = stale && impact ? percent(impact.ghcr_gh60_pct) : '—'
  const n = demo ? nearest(demo) : undefined
  const ctAt = facs?.find((f) => f.id === 'mims-nlm')
  const kgh = facs?.find((f) => f.id === 'kgh-vsp')
  const dayCt = facs?.filter((f) => f.capability.ct && f.capability.ct_hours && f.capability.ct_hours !== '24x7') ?? []
  const injury = rain ? profiles?.[rain.profile]?.label.toLowerCase() ?? rain.profile : 'this injury'

  const qs: Q[] = [
    {
      q: 'What problem are you solving?', tone: 'outside',
      a: <>Today the ambulance goes to the nearest hospital. For a serious injury that is often a small health centre with no scanner or surgeon, so the patient is moved again and loses the golden hour. Under today's rule, <N>{count(impact?.severe_to_chc_baseline)}</N> of <N>{count(impact?.n_severe)}</N> serious crashes on this highway land at a community health centre.</>,
      see: { label: 'Results', to: '/impact?chart=load' },
    },
    {
      q: 'How much does it help?', tone: 'chosen',
      a: <>Patients reaching treatment within the golden hour: <N>{percent(impact?.ghcr_baseline_pct)}%</N> today, <N>{gh60}%</N> with GH60, and <N>{stale ? percent(stale.ghcr_pct) : '—'}%</N> with GH60 if <N>{share(stale?.capability_error_rate)}%</N> of hospital records are out of date. Average time to treatment falls from <N>{minutes(impact?.mean_definitive_baseline_min)}</N> to <N>{minutes(impact?.mean_definitive_gh60_min)}</N> min.</>,
      see: { label: 'Results', to: '/impact' },
    },
    {
      q: 'Why drive past a closer hospital?', tone: 'chosen',
      a: <>Crash at km <N>{DEMO_CALL.corridor_km}</N>, <N>{hour(DEMO_CALL.hour)}</N>, head injury. {n?.name ?? '—'} is <N>{n?.sooner ?? '—'}</N> min closer, but it has no {demo ? demo.baseline.missing.map(capabilityLabel).join(', ').toLowerCase() : '—'}, so the patient waits and is moved again. Treatment starts <N>{n?.later ?? '—'}</N> min sooner at {demo?.recommendation.facility_name ?? '—'}.</>,
      see: { label: 'Compare trips', to: `/compare/call?${DEMO_SEARCH}` },
    },
    {
      q: 'Does GH60 diagnose the patient?', tone: 'marginal',
      a: <>No. It takes what the caller describes, works out what that injury needs (scanner, surgeon, blood, ICU), says how sure it is, and ranks hospitals by who has it. It never names a diagnosis.</>,
      see: { label: 'Send ambulance', to: `/call?${DEMO_SEARCH}` },
    },
    {
      q: 'Who makes the final decision?', tone: 'chosen',
      a: <>The dispatcher. GH60 suggests and shows why. It picks the same hospital as today in <N>{count(impact?.agreement_n)}</N> of <N>{count(impact?.n_severe)}</N> serious cases (<N>{percent(impact?.agreement_pct)}%</N>). A system that changed every decision would be suspect.</>,
      see: { label: 'Results', to: '/impact?chart=changes' },
    },
    {
      q: 'Is the hospital data real?', tone: 'marginal',
      a: <>Not yet. What each hospital can do is illustrative, not checked against the Andhra Pradesh state health directory, and every screen says so at the top. A pilot starts by verifying it with the state.</>,
      see: { label: 'Highway gaps, hospitals', to: '/corridor' },
    },
    {
      q: 'What if the hospital data is wrong or out of date?', tone: 'marginal',
      a: <>Every hospital shows when its info was last checked. If <N>{share(stale?.capability_error_rate)}%</N> of records are wrong, GH60 still gets <N>{stale ? percent(stale.ghcr_pct) : '—'}%</N> of patients there in time, against <N>{percent(impact?.ghcr_baseline_pct)}%</N> today. You can edit a hospital yourself and watch every call re-check.</>,
      see: { label: 'Edit a hospital', to: '/corridor' },
    },
    {
      q: 'What happens in rain and at night?', tone: 'outside',
      a: <>Rain slows the ambulance. In rain, <N>{count(rain?.uncovered_km)}</N> km of this highway ({runs(rain)}) is too far from any hospital that can treat a {injury} in time, whichever one the ambulance picks. Better routing cannot fix that; it shows where a trauma centre should go. At night the roads are emptier, but a scanner with day hours is closed, and GH60 checks that{dayCt.length ? <>: the CT at {dayCt.map((f) => `${f.name} (${f.capability.ct_hours})`).join(', ')}</> : ''}.</>,
      see: { label: 'Highway gaps in rain', to: '/corridor?condition=rain' },
    },
    {
      q: 'What if a CT scanner breaks?', tone: 'outside',
      a: <>Switch off the CT at {ctAt?.name ?? '—'} and the rain gap grows from <N>{count(rain?.uncovered_km)}</N> km to <N>{count(ctOut?.uncovered_km)}</N> km ({runs(ctOut)}). One scanner holds up that much of the road. Try it.</>,
      see: { label: 'Break the CT', to: '/corridor?condition=rain&whatif=mims-nlm:ct' },
    },
    {
      q: 'What if the best hospital is full?', tone: 'chosen',
      a: <>How full a hospital is counts in the ranking. {kgh?.name ?? '—'} is <N>{share(kgh?.occupancy)}%</N> full, so GH60 sends it <N>{kgh && impact ? count(impact.severe_load_gh60[kgh.name] ?? 0) : '—'}</N> of <N>{count(impact?.n_severe)}</N> serious cases.</>,
      see: { label: 'Results, hospital load', to: '/impact?chart=load' },
    },
    {
      q: 'What if the internet or the server goes down?', tone: 'within',
      a: <>The console keeps working on saved data and says OFFLINE at the top. It never shows a blank screen and never pretends to be live.</>,
    },
    {
      q: 'How does the hospital know the patient is coming?', tone: 'within',
      a: <>When the dispatcher sends the ambulance, the hospital gets an alert: when the patient arrives, what happened, and what to have ready.</>,
      see: { label: 'Hospital alert', to: '/prearrival' },
    },
    {
      q: 'Can it handle many calls at once?', tone: 'within',
      a: <>Yes. Waiting calls sit under Calls at the top. Open one, send the ambulance, press Next call. Each send is written to the log with the time and the hospital.</>,
      see: { label: 'Log', to: '/log' },
    },
    {
      q: 'How would this work in a real 108 control room?', tone: 'chosen',
      a: <>GH60 is one API call. The 108 dispatch software sends the crash details and gets back the ranked hospitals with the reasons. It sits inside the existing console; nobody learns a new tool.</>,
      see: { label: 'Architecture', to: '/architecture', external: true },
    },
    {
      q: 'Can we check your numbers ourselves?', tone: 'within',
      a: <>Yes. One script rebuilds all the data from scratch, and the tests pin every headline figure. Clone the repository and run the tests; the README has the exact commands.</>,
      see: { label: 'The repository', to: REPO, external: true },
    },
    {
      q: 'Where does GH60 fail?', tone: 'outside',
      a: <>We list it ourselves: out-of-date hospital data, night, rain, rural roads, and gaps that no routing can close.</>,
      see: { label: 'Where it fails', to: '/method?tab=limits' },
    },
    {
      q: 'How is this different from a maps app?', tone: 'chosen',
      a: <>A maps app finds the fastest road to a place you choose. GH60 chooses the place: the hospital that can actually treat this injury, and then counts the drive.</>,
      see: { label: 'Compare trips', to: `/compare/call?${DEMO_SEARCH}` },
    },
  ]

  return (
    <div className="mx-auto max-w-[980px] p-4 md:p-8">
      <ScreenTitle sub="The questions judges ask, with short answers. Every figure here comes from the live system. Press the link under an answer to show the proof.">
        Jury questions
      </ScreenTitle>
      <ColourKey row className="mb-6 border border-rule bg-surface p-4" />
      <ol className="divide-y divide-rule border-y border-rule">
        {qs.map((x, i) => (
          <li key={x.q} className={`grid gap-x-4 border-l-4 py-4 pl-4 md:grid-cols-[32px_minmax(0,1fr)] ${MEANING[x.tone].border}`}>
            <span className="num text-[15px] text-ink-2">{i + 1}</span>
            <div>
              <span className={`label ${MEANING[x.tone].text}`}>{TAG[x.tone]}</span>
              <h2 className="text-[18px] font-semibold leading-snug">{x.q}</h2>
              <p className="mt-1 max-w-[75ch] text-[15px] leading-relaxed">{x.a}</p>
              {x.see && (x.see.external
                ? <a href={x.see.to} className="mt-1.5 inline-block text-[14px] font-semibold text-chosen underline underline-offset-2">{x.see.label} →</a>
                : <Link to={x.see.to} className="mt-1.5 inline-block text-[14px] font-semibold text-chosen underline underline-offset-2">{x.see.label} →</Link>)}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
