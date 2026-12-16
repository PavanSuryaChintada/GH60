import { Link } from 'react-router-dom'
import { Progress } from '../components/Progress'
import { Dur, ScreenTitle } from '../components/ui'
import { hour, km } from '../lib/format'
import { caseLink, clearSent, stamp, useSent } from '../lib/sent'

/** Every ambulance sent in this demo, newest first. */
export function LogScreen() {
  const log = useSent()
  const th = 'label border-b border-ink px-3 py-2 text-left'
  const td = 'border-b border-rule px-3 py-2 align-top'
  const clear = () => { if (window.confirm('Clear the whole log? This cannot be undone.')) clearSent() }

  return (
    <div className="mx-auto max-w-[1100px] p-4 md:p-8">
      <ScreenTitle sub="Every ambulance sent in this demo, newest first, and each step after it. Done steps are green. Kept in this browser. No real ambulance or hospital is contacted.">
        Log
      </ScreenTitle>
      {log.length === 0 ? (
        <p className="text-[15px]">Nothing sent yet. When the 108 dispatcher presses <span className="font-semibold">Send ambulance here</span>, it shows here.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-[14px]">
            <thead>
              <tr><th className={th}>Sent</th><th className={th}>Call</th><th className={th}>Where</th><th className={th}>Injury</th><th className={th}>Sent to</th><th className={`${th} text-right`}>Treated at</th><th className={th}>Progress</th></tr>
            </thead>
            <tbody>
              {log.map((s) => (
                <tr key={s.at + s.key} className={s.handed_at ? 'bg-within/10' : ''}>
                  <td className={`${td} num whitespace-nowrap`}>{stamp(s.at)}</td>
                  <td className={td}><Link to={caseLink(s.key)} className="num underline underline-offset-2">{s.call}</Link></td>
                  <td className={`${td} num whitespace-nowrap`}>km {km(s.km)}, {hour(s.hour)}</td>
                  <td className={td}>{s.injury}</td>
                  <td className={`${td} font-semibold`}>{s.facility}</td>
                  <td className={`${td} text-right`}><Dur v={s.treated_min} /></td>
                  <td className={td}><Progress s={s} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-6 max-w-[80ch] text-[14px] text-ink-2">
        Hospital edits (Highway gaps, Edit) are logged on the server: what changed, when, by whom and why.
      </p>
      {log.length > 0 && (
        <button type="button" onClick={clear} className="mt-4 border border-outside px-3 py-1.5 text-[13px] font-semibold text-outside rounded hover:bg-outside/5">
          Clear the log
        </button>
      )}
    </div>
  )
}
