import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppRoutes } from '../App'
import { ACCOUNTS, signIn, signOut } from '../lib/auth'

/** Renders the console at a path, signed in (as the dispatcher unless told otherwise; null for signed out). */
export function renderAt(path: string, user: string | null = 'dispatcher') {
  const a = ACCOUNTS.find((x) => x.user === user)
  if (a) signIn(a.user, a.password); else signOut()
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>
    </QueryClientProvider>,
  )
}
