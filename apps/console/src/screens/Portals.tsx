import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useFacilities } from '../api/hooks'
import { Progress } from '../components/Progress'
import { Staleness } from '../components/Staleness'
import { Dur, ScreenTitle } from '../components/ui'
import { useAccount } from '../lib/auth'
import { hour, km, minutes, wholeMin } from '../lib/format'
import { alertLink, markHanded, markReady, sentId, useSent, type Sent } from '../lib/sent'
import { CapabilityControl } from './Corridor'

const primary = 'inline-flex h-10 items-center border border-chosen bg-chosen px-4 text-[14px] font-semibold text-paper rounded hover:border-ink hover:bg-ink'
const link = 'text-[14px] font-semibold text-chosen underline underline-offset-2'

/** A sent call as a card: open ones are white, finished ones turn green. */
function Card({ s, done, children }: { s: Sent; done: boolean; children: ReactNode }) {
  return (
    <li className={`border border-l-4 p-4 ${done ? 'border-within bg-within/10' : 'border-rule-strong border-l-chosen bg-paper'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="num text-[15px] font-semibold">{s.call}</span>
        <Progress s={s} />
      </div>
      {children}
    </li>
  )
}

/** Ambulance crew: where to pick up, where to drive, and the handover button. */
export function JobsScreen() {
  const log = useSent()
  const open = log.filter((s) => !s.handed_at)
  const done = log.filter((s) => s.handed_at)
  const body = (s: Sent) => (
    <>
      <p className="mt-2 text-[14px] text-ink-2">Pick up at km <span className="num text-ink">{km(s.km)}</span>, call at <span className="num text-ink">{hour(s.hour)}</span>. {s.injury}.</p>
      <p className="mt-1 text-[13px] text-ink-2">Drive to</p>
      <p className="font-cond text-[24px] font-semibold leading-tight">{s.facility}</p>
      <p className="mt-1 text-[14px]">Gets there <Dur v={s.eta_min} /> after the call.</p>
    </>
  )
  return (
    <div className="mx-auto max-w-[900px] p-4 md:p-8">
      <ScreenTitle sub="Every ambulance the dispatcher sends shows here. Demo: one crew sees every job.">Jobs</ScreenTitle>
      {open.length === 0 && <p className="text-[15px]">No open jobs. When the dispatcher sends an ambulance, it shows here.</p>}
      <ul className="grid gap-3">
        {open.map((s) => (
          <Card key={sentId(s)} s={s} done={false}>
            {body(s)}
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button type="button" className={primary} onClick={() => markHanded(sentId(s))}>Patient handed over</button>
              <Link className={link} to={alertLink(s.key)}>What the hospital was told</Link>
            </div>
          </Card>
        ))}
      </ul>
      {done.length > 0 && <>
        <h2 className="mb-2 mt-8 text-[16px] font-semibold">Done</h2>
        <ul className="grid gap-3">{done.map((s) => <Card key={sentId(s)} s={s} done>{body(s)}</Card>)}</ul>
      </>}
    </div>
  )
}

/** Receiving hospital: patients on their way here, and this hospital's own data. */
export function IncomingScreen() {
  const account = useAccount()
  const log = useSent()
  const facs = useFacilities().data?.facilities
  const me = facs?.find((f) => f.id === account?.facility)
  const mine = log.filter((s) => s.facility_id === account?.facility)
  return (
    <div className="mx-auto max-w-[900px] p-4 md:p-8">
      <ScreenTitle sub="Patients GH60 sends here, newest first. Press We are ready so the dispatcher and the crew can see it.">
        Incoming patients{me ? `, ${me.name}` : ''}
      </ScreenTitle>
      {mine.length === 0 && <p className="text-[15px]">No patients on the way. When the dispatcher sends one here, it shows at once.</p>}
      <ul className="grid gap-3">
        {mine.map((s) => (
          <Card key={sentId(s)} s={s} done={!!s.ready_at}>
            <p className="mt-2 text-[22px] font-semibold leading-tight" title={`ETA ${minutes(s.eta_min)} min from the call`}>
              Arrives <span className="num">{wholeMin(s.eta_min)}</span> min after the call
            </p>
            <p className="mt-1 text-[15px]">{s.injury}. Crash at km <span className="num">{km(s.km)}</span>, <span className="num">{hour(s.hour)}</span>.</p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              {!s.ready_at && <button type="button" className={primary} onClick={() => markReady(sentId(s))}>We are ready</button>}
              <Link className={link} to={alertLink(s.key)}>What to have ready</Link>
            </div>
          </Card>
        ))}
      </ul>

      {me && facs && (
        <section aria-label="Our hospital data" className="mt-10 border-t border-ink pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[18px] font-semibold">Our hospital data</h2>
            <Staleness days={me.provenance.verified_days_ago} freshness={me.freshness} />
          </div>
          <p className="mt-1 max-w-[70ch] text-[14px] text-ink-2">
            GH60 sends patients by what this record says. If the CT is down or the ICU is full, change it here and every call is checked again.
          </p>
          <div className="mt-3 border border-rule bg-paper p-4"><CapabilityControl facility={me} facilities={facs} /></div>
        </section>
      )}
    </div>
  )
}
