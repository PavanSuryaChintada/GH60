import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { percent } from '../lib/format'
import { clearSent } from '../lib/sent'
import { impact, sensitivity, snap } from './fixtures'
import type { Incident } from '../api/types'
import { renderAt } from './render'

beforeAll(() => { vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))) })
afterAll(() => { vi.unstubAllGlobals() })
beforeEach(() => clearSent())
afterEach(cleanup)

const T = { timeout: 3000 }
const incidents = snap['GET /api/incidents'] as Incident[]

describe('Calls, send and log', () => {
  it('a sent call leaves Waiting, shows under Sent, and is in the log', async () => {
    renderAt('/incident/INC-001')
    fireEvent.click(await screen.findByRole('button', { name: /Send ambulance here/ }, T))
    expect(screen.getByText(/Ambulance sent to/)).toBeTruthy()

    const bell = screen.getByRole('button', { name: /^Calls/ })
    expect(bell.textContent).toContain(String(incidents.length - 1))
    fireEvent.click(bell)
    const panel = screen.getByRole('region', { name: 'Calls' })
    expect(within(panel).queryByText('INC-001')).toBeNull()
    fireEvent.click(within(panel).getByRole('tab', { name: /Sent/ }))
    expect(within(panel).getByText('INC-001')).toBeTruthy()

    fireEvent.click(within(panel).getByRole('button', { name: 'Open the log' }))
    expect(await screen.findByRole('heading', { name: 'Log' }, T)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'INC-001' })).toBeTruthy()
  })

  it('Next call opens a call still waiting', async () => {
    renderAt('/incident/INC-001')
    fireEvent.click(await screen.findByRole('button', { name: /Send ambulance here/ }, T))
    fireEvent.click(screen.getByRole('link', { name: /Next call/ }))
    expect(await screen.findByRole('button', { name: /Send ambulance here/ }, T)).toBeTruthy()
  })
})

describe('Jury questions', () => {
  it('the GH60 figure never appears without the stale-data figure', async () => {
    renderAt('/questions')
    const q = await screen.findByRole('heading', { name: 'How much does it help?' }, T)
    const stale = sensitivity.sensitivity.find((r) => Math.abs(r.capability_error_rate - 0.3) < 1e-9)!
    await waitFor(() => expect(q.nextElementSibling!.textContent).toContain(`${percent(impact.ghcr_gh60_pct)}%`), T)
    expect(q.nextElementSibling!.textContent).toContain(`${percent(stale.ghcr_pct)}%`)
  })
})
