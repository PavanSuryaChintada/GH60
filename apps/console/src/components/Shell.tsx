import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { useOffline } from '../api/client'
import { useConstants, useCorridor } from '../api/hooks'
import { DEMO_SEARCH, lastCase, rememberCase } from '../lib/case'
import { CallsMenu } from './Calls'
import { Icon, type IconName } from './Icons'
import { Tour } from './Tour'

export type ShellContext = { startTour: () => void }
export const useShell = () => useOutletContext<ShellContext>()

export function Shell() {
  const offline = useOffline()
  const constants = useConstants()
  const corridor = useCorridor()
  const { pathname, search } = useLocation()
  rememberCase(pathname, search) // so Compare and Pre-arrival follow the case last opened
  const [tourStep, setTourStep] = useState<number | null>(null)
  const tourButton = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  // "Take the tour" on the public page links to /console?tour=1
  useEffect(() => {
    if (new URLSearchParams(search).get('tour') !== '1') return
    navigate(pathname, { replace: true })
    setTourStep(0)
  }, []) // once, on arrival

  const links: { to: string; label: string; icon: IconName; match: string[] }[] = [
    { to: `/call?${DEMO_SEARCH}`, label: 'Send ambulance', icon: 'ambulance', match: ['/call', '/incident'] },
    { to: '/log', label: 'Log', icon: 'list', match: ['/log'] },
    { to: lastCase.compare, label: 'Compare trips', icon: 'timelines', match: ['/compare'] },
    { to: '/corridor', label: 'Highway gaps', icon: 'road', match: ['/corridor'] },
    { to: '/impact', label: 'Results', icon: 'bars', match: ['/impact'] },
    { to: '/method', label: 'How it works', icon: 'book', match: ['/method'] },
    { to: lastCase.prearrival ?? '/prearrival', label: 'Hospital alert', icon: 'bell', match: ['/prearrival'] },
    { to: '/questions', label: 'Jury questions', icon: 'question', match: ['/questions'] },
    { to: '/home', label: 'About', icon: 'home', match: ['/home'] },
  ]

  return (
    <div className="flex h-screen min-w-0 flex-col">
      <header className="flex shrink-0 flex-wrap items-stretch bg-ink text-paper print:border-b print:border-ink print:bg-paper print:text-ink md:h-12 md:flex-nowrap">
        <div className="flex min-w-0 items-center gap-4 px-6 py-2 md:py-0">
          <a href="/" aria-label="Back to the GH60 site" className="screen-only text-[12px] text-rule-strong hover:text-paper"><span aria-hidden>← Site</span></a>
          <Link to="/" className="flex items-center gap-2 font-cond text-[20px] font-semibold leading-none">
            <span aria-hidden className="inline-block h-3 w-3 bg-chosen print:hidden" />GH60
          </Link>
          <span className="truncate text-[13px] text-rule-strong print:text-ink-2">{corridor.data?.name}</span>
          <button ref={tourButton} type="button" aria-haspopup="dialog" onClick={() => setTourStep(0)}
            className="screen-only label border border-paper/40 px-2.5 py-1 !text-paper rounded hover:bg-paper/10">
            Tour
          </button>
          <CallsMenu />
        </div>
        {offline && (
          <div role="status" className="label flex items-center border-l-2 border-ink bg-surface-2 px-4 py-2 !text-ink md:py-0">
            OFFLINE — SERVING COMMITTED FIXTURES
          </div>
        )}
        {/* Persistent, never dismissible. Capability values are illustrative. */}
        <div role="note" data-tour="provenance" className="label flex w-full items-center border-t border-rule-strong bg-surface-2 px-4 py-2 !text-marginal md:ml-auto md:w-auto md:border-l md:border-t-0 md:py-0">
          {constants.data?.provenance_warning ?? 'Capability values are illustrative.'}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav aria-label="Screens" className="screen-only shrink-0 bg-ink md:w-[188px]">
          <div className="label hidden border-t border-paper/10 px-4 pb-1 pt-4 !text-rule-strong md:block">Menu</div>
          {/* phones: one row that scrolls sideways, not a wrapped block of links */}
          <ul className="flex overflow-x-auto md:block md:overflow-visible md:pb-2">
            {links.map((l) => {
              const here = l.match.some((m) => pathname.startsWith(m))
              return (
                <li key={l.label}>
                  <Link
                    to={l.to}
                    aria-current={here ? 'page' : undefined}
                    className={`flex items-center gap-2.5 whitespace-nowrap border-b-[3px] px-4 py-2.5 text-[13px] md:border-b-0 md:border-l-[3px] md:py-2 ${here ? 'border-paper bg-paper/10 font-semibold text-paper' : 'border-transparent text-rule-strong hover:bg-paper/5 hover:text-paper'}`}
                  >
                    <Icon name={l.icon} size={16} />{l.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <main className="min-h-0 min-w-0 flex-1 overflow-auto">
          <Outlet context={{ startTour: () => setTourStep(0) } satisfies ShellContext} />
        </main>
      </div>
      <Tour step={tourStep} onStep={setTourStep} onClose={() => { setTourStep(null); tourButton.current?.focus() }} />
    </div>
  )
}
