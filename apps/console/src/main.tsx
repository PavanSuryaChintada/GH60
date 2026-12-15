import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AppRoutes } from './App'
import { Landing } from './screens/Landing'
import './index.css'

// Fetched once, refreshed only when a capability change invalidates everything.
// No background refetching: nothing on screen should change on its own.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false },
  },
})

// The public page is /, the console lives under /console with its routes unchanged.
const { pathname, search } = window.location
const inConsole = pathname === '/console' || pathname.startsWith('/console/')
// links from before the move (/call, /corridor, ...) still reach the console
if (!inConsole && pathname !== '/') window.location.replace(`/console${pathname}${search}`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {inConsole
        ? <BrowserRouter basename="/console"><AppRoutes /></BrowserRouter>
        : <Landing />}
    </QueryClientProvider>
  </StrictMode>,
)
