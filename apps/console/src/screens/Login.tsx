import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useConstants, useFacilities } from '../api/hooks'
import { Icon, type IconName } from '../components/Icons'
import { StepNo } from '../components/Site'
import { ACCOUNTS, HOME, signIn, useAccount, type Account } from '../lib/auth'

/** One sign-in page for every portal. The demo accounts sit beside the form: click one to sign in. */
export function Login() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const account = useAccount()
  const facilities = useFacilities().data?.facilities
  const warning = useConstants().data?.provenance_warning
  const [user, setUser] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const next = params.get('next')
  const go = (a: Account) => navigate(next ?? HOME[a.role], { replace: true })
  if (account && !next) return <Navigate to={HOME[account.role]} replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const a = signIn(user, password)
    if (a) go(a)
    else setError('Wrong username or password. Click a demo account instead.')
  }
  const quick = (a: Account) => { signIn(a.user, a.password); go(a) }
  const where = (a: Account) => (a.facility ? facilities?.find((f) => f.id === a.facility)?.name ?? a.facility : null)
  const icon: Record<Account['role'], IconName> = { dispatcher: 'bell', crew: 'ambulance', hospital: 'hospital', health: 'bars' }
  const input = 'w-full border border-rule-strong bg-paper px-3 py-2 text-[15px] text-ink rounded hover:border-ink-2'

  return (
    <div className="min-h-screen bg-surface-2">
      <header className="flex h-12 items-center gap-4 bg-ink px-6 text-paper">
        <a href="/" className="text-[12px] text-rule-strong hover:text-paper">← Site</a>
        <span className="flex items-center gap-2 font-cond text-[20px] font-semibold"><span aria-hidden className="h-3 w-3 bg-chosen" />GH60</span>
      </header>

      <main className="mx-auto grid max-w-[1100px] gap-6 p-4 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:p-10">
        <form onSubmit={submit} aria-label="Sign in" className="self-start border border-rule bg-paper p-6">
          <h1 className="title">Sign in</h1>
          <p className="mt-1 text-[14px] text-ink-2">One sign-in for every portal: dispatch, ambulance, hospital and health department.</p>
          <label className="mt-5 block text-[13px] font-medium">Username
            <input className={`mt-1 ${input}`} autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} required />
          </label>
          <label className="mt-3 block text-[13px] font-medium">Password
            <input className={`mt-1 ${input}`} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {error && <p role="alert" className="mt-3 text-[13px] text-outside">{error}</p>}
          <button type="submit" className="mt-5 h-11 w-full border border-chosen bg-chosen text-[15px] font-semibold text-paper rounded hover:border-ink hover:bg-ink">Sign in</button>
        </form>

        <section aria-label="Demo accounts" className="border border-rule bg-paper p-6">
          <h2 className="text-[18px] font-semibold">Demo accounts</h2>
          <p className="mt-1 text-[14px] text-ink-2">Click one to sign in. Open two browser tabs with different accounts to watch a call move between them.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {ACCOUNTS.map((a) => (
              <li key={a.user}>
                <button type="button" onClick={() => quick(a)} aria-label={`Sign in as ${a.title}${where(a) ? `, ${where(a)}` : ''}`}
                  className="flex h-full w-full flex-col items-start border border-rule-strong p-3 text-left rounded hover:border-chosen hover:bg-chosen/5">
                  <span className="flex items-center gap-2 text-[15px] font-semibold">
                    <span aria-hidden className="flex h-8 w-8 items-center justify-center bg-chosen text-paper rounded"><Icon name={icon[a.role]} size={18} /></span>
                    {a.title}
                  </span>
                  {where(a) && <span className="text-[13px] font-medium text-chosen">{where(a)}</span>}
                  <span className="mt-0.5 text-[13px] text-ink-2">{a.does}</span>
                  <span className="mt-2 text-[12px] text-ink-2">User <span className="num text-ink">{a.user}</span> · Password <span className="num text-ink">{a.password}</span></span>
                </button>
              </li>
            ))}
          </ul>

          <h2 className="mt-6 text-[16px] font-semibold">Show the flow</h2>
          <ol className="mt-2 grid gap-2 text-[14px]">
            <li className="flex items-start gap-3"><StepNo n={1} /><span><b>108 dispatcher:</b> open a call from Calls and press Send ambulance here.</span></li>
            <li className="flex items-start gap-3"><StepNo n={2} /><span><b>Hospital:</b> the patient shows under Incoming patients. Press We are ready.</span></li>
            <li className="flex items-start gap-3"><StepNo n={3} /><span><b>Ambulance crew:</b> the job shows where to drive. Press Patient handed over.</span></li>
            <li className="flex items-start gap-3"><StepNo n={4} /><span><b>Health department:</b> every step, with its time, is in the Log. Done steps turn green.</span></li>
          </ol>
          <p className="mt-5 border-l-4 border-marginal bg-surface-2 px-3 py-2 text-[13px]">
            Demo accounts, not real security. No real ambulance or hospital is contacted. {warning}
          </p>
        </section>
      </main>
    </div>
  )
}
