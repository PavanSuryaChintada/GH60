import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { useOffline } from '../api/client'
import { useConstants, useCorridor } from '../api/hooks'
import { DEMO_SEARCH, lastCase, rememberCase } from '../lib/case'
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

  const links: { to: string; label: string; match: string[] }[] = [
    { to: '/', label: 'Home', match: [] },
    { to: `/call?${DEMO_SEARCH}`, label: 'Dispatch', match: ['/call', '/incident'] },
    { to: lastCase.compare, label: 'Compare', match: ['/compare'] },
    { to: '/corridor', label: 'Corridor coverage', match: ['/corridor'] },
    { to: '/impact', label: 'Impact', match: ['/impact'] },
    { to: '/method', label: 'Method and limits', match: ['/method'] },
    { to: lastCase.prearrival ?? '/prearrival', label: 'Pre-arrival', match: ['/prearrival'] },
  ]

  return (
    <div className="flex h-screen min-w-0 flex-col">
      <header className="flex shrink-0 flex-wrap items-stretch border-b border-rule-strong bg-paper md:h-12 md:flex-nowrap">
        <div className="flex min-w-0 items-center gap-4 px-6 py-2 md:py-0">
          <a href="/" aria-label="Back to the GH60 site" className="screen-only text-[12px] text-ink-2 hover:text-ink"><span aria-hidden>← GH60</span></a>
          <Link to="/" className="font-cond text-[20px] font-semibold leading-none">GH60</Link>
          <span className="truncate text-[13px] text-ink-2">{corridor.data?.name}</span>
          <button ref={tourButton} type="button" aria-haspopup="dialog" onClick={() => setTourStep(0)}
            className="screen-only label border border-rule-strong bg-paper px-2 py-0.5 !text-ink rounded hover:bg-surface-2">
            Tour
          </button>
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
        <nav aria-label="Screens" className="screen-only shrink-0 border-b border-rule md:w-[180px] md:border-b-0 md:border-r">
          <ul className="flex flex-wrap md:block md:py-2">
            {links.map((l) => {
              const here = (l.to === '/' && pathname === '/') || l.match.some((m) => pathname.startsWith(m))
              return (
                <li key={l.label}>
                  <Link
                    to={l.to}
                    aria-current={here ? 'page' : undefined}
                    className={`block border-l-2 px-4 py-1.5 text-[13px] ${here ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}
                  >
                    {l.label}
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
