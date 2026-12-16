import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import limitsDoc from '../../../../docs/LIMITS.md?raw'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Decision, Prearrival } from '../api/types'
import { DEMO_SEARCH } from '../lib/case'
import { snap } from './fixtures'
import { renderAt } from './render'

// The API is down: every fetch fails at the network.
beforeAll(() => { vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))) })
afterAll(() => { vi.unstubAllGlobals() })
afterEach(cleanup)

describe('offline fallback', () => {
  it('opens on the demo call from committed fixtures, with the honest banner', async () => {
    renderAt(`/call?${DEMO_SEARCH}`)
    expect(await screen.findByText('OFFLINE — SERVING COMMITTED FIXTURES')).toBeTruthy()
    expect((await screen.findAllByText(/CHC Cheepurupalli/)).length).toBeGreaterThan(0)
    expect((await screen.findByRole('region', { name: 'Answer' })).textContent).toMatch(/treatment starts \d+ min later/)
    expect(screen.getByRole('note').textContent).toMatch(/illustrative/i)
  })

  it.each([
    ['/incident/INC-015', /Head injury, altered consciousness/],
    ['/compare/INC-015', /Two trips, side by side/],
    ['/corridor', /Only a new hospital can/],
    ['/impact', /Golden Hour Compliance Rate/],
    ['/method', /the model/],
    ['/method?tab=limits', /where this fails/],
    ['/prearrival/INC-015', /not a diagnosis/],
    ['/home', /Which hospital should this ambulance drive to/],
  ])('renders %s from fixtures', async (path, text) => {
    renderAt(path)
    expect((await screen.findAllByText(text)).length).toBeGreaterThan(0)
    expect(await screen.findByText('OFFLINE — SERVING COMMITTED FIXTURES')).toBeTruthy()
  })

  it('falls back when the API answers but the body times out', async () => {
    const stalled = { ok: true, status: 200, json: () => Promise.reject(new DOMException('signal timed out', 'TimeoutError')) }
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(stalled as unknown as Response))
    try {
      renderAt(`/call?${DEMO_SEARCH}`)
      await waitFor(() => expect(screen.getByRole('region', { name: 'Answer' }).textContent).toMatch(/treatment starts \d+ min later/))
      expect(screen.queryByText(/signal timed out/)).toBeNull()
    } finally {
      vi.mocked(fetch).mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')))
    }
  })

  it('shows the two rain gaps merging when the CT at MIMS Nellimarla is out of service', async () => {
    renderAt('/corridor?condition=rain')
    expect(await screen.findByText(/in 2 stretches: km 34–54 and km 74–85/)).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: /Maharajah's Institute/ }))
    expect(await screen.findByText(/km 34–85, 52 km/)).toBeTruthy()
    expect(screen.queryByText(/in 2 stretches/)).toBeNull()
    expect(screen.getByText(/With the CT at/).textContent).toMatch(/52 km .* instead of 33 km .* clear weather: 40 km \(km 40–79\),\s*instead of 0/s)
    // the same property at the north end
    fireEvent.click(screen.getByRole('button', { name: 'RIMS Srikakulam' }))
    expect(await screen.findByText(/With the CT at RIMS Srikakulam/)).toBeTruthy()
    expect(screen.getByText(/With the CT at/).textContent).toMatch(/64 km .*\(km 0–1, km 5–54 and km 74–85\).* clear weather: 22 km \(km 9–30\)/s)
  })

  it('says so, rather than inventing figures, for a call that is not in the fixtures', async () => {
    renderAt('/call?km=12&hour=9&profile=burns_major&rain=0&entrapment=0')
    expect((await screen.findAllByText(/Not in the offline fixtures/)).length).toBeGreaterThan(0)
  })

  it('pre-arrival ticks only what the receiving hospital lists, from the decision', async () => {
    const id = 'INC-015'
    const p = snap[`GET /api/prearrival/${id}`] as Prearrival
    const d = snap[`GET /api/incidents/${id}/decision`] as Decision
    const missing = d.candidates.find((c) => c.facility_id === p.facility.id)!.missing
    const required = Object.keys(p.required_capability)
    renderAt(`/prearrival/${id}`)
    await screen.findAllByText(/listed here/)
    expect(screen.queryAllByText('not listed here').length).toBe(required.filter((k) => missing.includes(k as never)).length)
    expect(screen.queryAllByText('listed here').length).toBe(required.filter((k) => !missing.includes(k as never)).length)
  })

  it('keeps every limit, one row each, under a plain headline', async () => {
    renderAt('/method?tab=limits')
    const rows = await screen.findAllByText((_, el) => el?.tagName === 'SUMMARY')
    expect(rows).toHaveLength(limitsDoc.split(/^## /m).length - 1)
    expect(rows[0].textContent).toMatch(/Hospital data goes stale.*Stale capability data is the binding constraint/)
    // the document's words are inside the row, not dropped
    expect(rows[0].parentElement!.textContent).toContain('A state directory records what a facility is')
  })

  it('sorts the constants by value', async () => {
    renderAt('/method')
    const sortBy = await screen.findByRole('button', { name: /^Value/ })
    fireEvent.click(sortBy)
    const first = (t: string) => parseFloat(t.replace(/^[^\d.-]+/, ''))
    const values = [...sortBy.closest('table')!.querySelectorAll('tbody tr td:nth-child(2)')].map((td) => first(td.textContent!))
    expect(values.length).toBeGreaterThan(3)
    expect(values).toEqual([...values].sort((a, b) => a - b))
  })
})
