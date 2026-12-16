import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ACCOUNTS } from '../lib/auth'
import { DEMO_SEARCH } from '../lib/case'
import { clearSent } from '../lib/sent'
import { demoDecision } from './fixtures'
import { renderAt } from './render'

beforeAll(() => { vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))) })
afterAll(() => { vi.unstubAllGlobals() })
beforeEach(() => clearSent())
afterEach(cleanup)

const T = { timeout: 3000 }
const stage = (name: string) => within(screen.getAllByRole('list', { name: 'Progress' })[0]).getByText(name).closest('li')!.textContent!

describe('Sign in', () => {
  it('signed out, the console asks you to sign in; a demo account signs in with one click', async () => {
    renderAt(`/call?${DEMO_SEARCH}`, null)
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in as 108 dispatcher' }, T))
    expect(await screen.findByRole('region', { name: 'Answer' }, T)).toBeTruthy()
  })

  it('a wrong password is refused, in plain words', async () => {
    renderAt('/login', null)
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'dispatcher' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('alert').textContent).toMatch(/Wrong username or password/)
  })

  it('each portal stays on its own screens', async () => {
    renderAt(`/call?${DEMO_SEARCH}`, 'crew')
    expect(await screen.findByRole('heading', { name: 'Jobs' }, T)).toBeTruthy()
  })
})

describe('The flow across accounts', () => {
  it('dispatcher sends, hospital gets ready, crew hands over, and each done step is marked', async () => {
    renderAt(`/call?${DEMO_SEARCH}`)
    fireEvent.click(await screen.findByRole('button', { name: /Send ambulance here/ }, T))
    cleanup()

    const hospital = ACCOUNTS.find((a) => a.facility === demoDecision.recommendation.facility_id)!
    renderAt('/incoming', hospital.user)
    fireEvent.click(await screen.findByRole('button', { name: 'We are ready' }, T))
    expect(stage('Hospital ready')).toMatch(/done/)
    expect(stage('Handed over')).toMatch(/not yet/)
    cleanup()

    renderAt('/jobs', 'crew')
    expect((await screen.findByText(demoDecision.recommendation.facility_name, undefined, T))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Patient handed over' }))
    expect(await screen.findByRole('heading', { name: 'Done' }, T)).toBeTruthy()
    cleanup()

    renderAt('/log', 'health')
    await screen.findByRole('heading', { name: 'Log' }, T)
    expect(stage('Sent')).toMatch(/done/)
    expect(stage('Handed over')).toMatch(/done/)
  })
})
