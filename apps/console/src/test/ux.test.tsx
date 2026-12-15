import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { STEPS } from '../components/Tour'
import { DEMO_SEARCH } from '../lib/case'
import { minutes, percent } from '../lib/format'
import { HELP, type Help } from '../lib/help'
import { demoDecision, impact, sensitivity } from './fixtures'
import { renderAt } from './render'

// The API is down: the committed snapshot serves every figure.
beforeAll(() => { vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))) })
afterAll(() => { vi.unstubAllGlobals() })
afterEach(cleanup)

const T = { timeout: 3000 }

describe('Home, answer panel, help and tour', () => {
  it('Home opens first and leads to dispatch', async () => {
    renderAt('/')
    expect(await screen.findByText(/Which hospital should this ambulance drive to/, undefined, T)).toBeTruthy()
    expect(await screen.findByText('OFFLINE — SERVING COMMITTED FIXTURES', undefined, T)).toBeTruthy()
    expect(screen.getAllByRole('note').length).toBe(1)
    expect(screen.getByRole('note').textContent).toMatch(/illustrative/i)
    const row = sensitivity.sensitivity.find((r) => Math.abs(r.capability_error_rate - 0.3) < 1e-9)!
    // impact and sensitivity arrive separately; wait for both, never hardcode the figures
    await waitFor(() => {
      const t = screen.getByTestId('ghcr').textContent
      for (const f of [percent(impact.ghcr_baseline_pct), percent(impact.ghcr_gh60_pct), percent(row.ghcr_pct)]) expect(t).toContain(f)
    }, T)
    // the demo call, decided, on Home itself
    expect((await screen.findAllByText(minutes(demoDecision.baseline.expected_definitive_min), undefined, T)).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('link', { name: 'Open the dispatch console' }))
    expect(await screen.findByRole('region', { name: 'Answer' }, T)).toBeTruthy()
  })

  it('puts the answer first: destination, definitive care and the verdict, once', async () => {
    renderAt(`/call?${DEMO_SEARCH}`)
    const answer = await screen.findByRole('region', { name: 'Answer' }, T)
    await within(answer).findByText(demoDecision.recommendation.facility_name, undefined, T)
    expect(answer.querySelector('[data-figure="definitive"]')!.textContent).toContain(minutes(demoDecision.recommendation.expected_definitive_min))
    expect(within(answer).getByText(/slower to definitive care/)).toBeTruthy()
    expect(screen.getAllByText(/slower to definitive care/).length).toBe(1)
  })

  it('opens a help popover and closes it with Escape or an outside click', async () => {
    renderAt(`/call?${DEMO_SEARCH}`)
    const btn = await screen.findByRole('button', { name: 'What is this: Send the ambulance to' }, T)
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText(HELP.answer.body)).toBeTruthy()
    fireEvent.keyDown(btn, { key: 'Escape' })
    expect(screen.queryByText(HELP.answer.body)).toBeNull()
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(btn)
    fireEvent.click(btn)
    expect(screen.getByText(HELP.answer.body)).toBeTruthy()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByText(HELP.answer.body)).toBeNull()
  })

  it('help texts carry no figures', () => {
    for (const h of Object.values(HELP) as Help[]) {
      for (const t of [h.title, h.body]) expect(t.replace(/GH60/g, '')).not.toMatch(/\d/)
    }
  })

  it('runs the tour from the header button only, and Escape returns focus to it', async () => {
    renderAt('/')
    expect(screen.queryByRole('dialog')).toBeNull()
    const tour = screen.getByRole('button', { name: 'Tour' })
    fireEvent.click(tour)
    const dlg = await screen.findByRole('dialog', undefined, T)
    expect(dlg.textContent).toContain(`Step 1 of ${STEPS.length}`)
    expect(dlg.textContent).toContain(HELP.home.body)
    fireEvent.click(within(dlg).getByRole('button', { name: 'Next' }))
    await within(screen.getByRole('dialog')).findByText(HELP.demoCall.body, undefined, T)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('dialog').textContent).toContain(HELP.home.body)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(tour)
  })

  it('starts the tour on arrival from the public page link', async () => {
    renderAt('/?tour=1')
    const dlg = await screen.findByRole('dialog', undefined, T)
    expect(dlg.textContent).toContain(HELP.home.body)
  })

  it('every tour target exists on its route', async () => {
    for (const s of STEPS) {
      renderAt(s.to ?? '/')
      await waitFor(() => expect(document.querySelector(`[data-tour="${s.target}"]`)).not.toBeNull(), { timeout: 3000 })
      cleanup()
    }
  }, 30_000)
})
