import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderAt } from './render'
import { snap } from './fixtures'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('capability control', () => {
  it('switching off the CT at Nellimarla sends one PATCH and shows the reroute count', async () => {
    const patches: [string, unknown][] = []
    const facility = (snap['GET /api/facilities'] as { facilities: { id: string }[] }).facilities.find((f) => f.id === 'mims-nlm')
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      const path = new URL(url).pathname + new URL(url).search
      if (init?.method === 'PATCH') {
        patches.push([path, JSON.parse(String(init.body))])
        // the shape the API returns; the count is the test's input, not the UI's
        return Promise.resolve(new Response(JSON.stringify({
          facility, applied: { ct: { from: 1, to: 0 } }, incidents_rerouted: 9,
          moved: [{ incident_id: 'INC-018', from: 'mims-nlm', to: '7h-vsp' }],
        })))
      }
      return Promise.resolve(new Response(JSON.stringify(snap['GET ' + path])))
    }))

    renderAt('/corridor')
    // the name also labels a what-if button; take the facility table's row
    const row = (await screen.findAllByText("Maharajah's Institute of Medical Sciences, Nellimarla")).map((e) => e.closest('tr')).find(Boolean)!
    fireEvent.click(within(row).getByRole('button', { name: 'Edit' }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'CT scanner' }))
    fireEvent.click(screen.getByRole('button', { name: /save and re-check/i }))

    const status = await screen.findByText('sample crashes now go to a different hospital')
    expect(status.textContent).toContain('9')
    expect(patches).toEqual([['/api/facilities/mims-nlm/capability', { ct: false, changed_by: 'console' }]])
    expect(screen.queryByText('OFFLINE — SERVING COMMITTED FIXTURES')).toBeNull()
  })
})
