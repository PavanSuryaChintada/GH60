import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { minutes, percent } from '../lib/format'
import { ArchitecturePage } from '../screens/ArchitecturePage'
import { Landing } from '../screens/Landing'
import { impact, sensitivity } from './fixtures'

// The API is down: the committed snapshot serves every figure.
beforeAll(() => { vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))) })
afterAll(() => { vi.unstubAllGlobals() })
afterEach(cleanup)

describe('public page', () => {
  it('shows the figure strip with 52% beside 84%, links into the console, and says it is offline', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
    render(<QueryClientProvider client={qc}><Landing /></QueryClientProvider>)
    const stale = sensitivity.sensitivity.find((r) => Math.abs(r.capability_error_rate - 0.3) < 1e-9)!
    await waitFor(() => {
      const t = screen.getByTestId('ghcr').textContent
      for (const f of [percent(impact.ghcr_baseline_pct), percent(impact.ghcr_gh60_pct), percent(stale.ghcr_pct), minutes(impact.mean_time_saved_min)]) expect(t).toContain(f)
    }, { timeout: 3000 })
    expect(await screen.findByText('OFFLINE — SERVING COMMITTED FIXTURES')).toBeTruthy()
    expect(screen.getByRole('note').textContent).toMatch(/illustrative/i)
    expect(screen.getAllByRole('link', { name: 'Open portal' }).every((a) => a.getAttribute('href') === '/console')).toBe(true)
    expect(screen.getByRole('link', { name: 'Take the tour' }).getAttribute('href')).toBe('/console?tour=1')
  })

  it('architecture page lists the stack and every API route, with the provenance banner', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
    render(<QueryClientProvider client={qc}><ArchitecturePage /></QueryClientProvider>)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('How GH60 is built.')
    for (const t of ['FastAPI', 'MapLibre GL JS', 'TanStack Query', 'gh60_core']) expect(screen.getAllByText(t).length).toBeGreaterThan(0)
    expect(screen.getByText('/api/facilities/{facility_id}/capability')).toBeTruthy()
    expect((await screen.findByRole('note')).textContent).toMatch(/illustrative/i)
  })
})
