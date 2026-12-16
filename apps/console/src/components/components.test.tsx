import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GhcrFigures } from '../screens/Impact'
import { demoDecision, impact, sensitivity } from '../test/fixtures'
import { CandidateTable } from './CandidateTable'
import { TimelineStrip } from './TimelineStrip'

afterEach(cleanup)

describe('CandidateTable', () => {
  it('puts the recommendation first, then sorts by expected time to definitive care', () => {
    const { container } = render(<CandidateTable decision={demoDecision} />)
    const rows = [...container.querySelectorAll('li[data-facility]')]
    expect(rows).toHaveLength(demoDecision.candidates.length)
    expect(rows[0].getAttribute('data-facility')).toBe(demoDecision.recommendation.facility_id)
    expect(rows[0].getAttribute('data-role')).toBe('recommendation')
    const defs = rows.slice(1).map((r) => Number(r.getAttribute('data-min')))
    expect(defs).toEqual([...defs].sort((a, b) => a - b))
  })

  it('shows the top three until asked for every destination', () => {
    const { container, getByRole } = render(<CandidateTable decision={demoDecision} limit={3} />)
    expect(container.querySelectorAll('li[data-facility]')).toHaveLength(3)
    fireEvent.click(getByRole('button', { name: `Show all ${demoDecision.candidates.length} hospitals` }))
    expect(container.querySelectorAll('li[data-facility]')).toHaveLength(demoDecision.candidates.length)
  })

  it('marks current practice and crosses out what it is missing', () => {
    const { container } = render(<CandidateTable decision={demoDecision} />)
    const base = container.querySelector('li[data-role="baseline"]')!
    expect(base.getAttribute('data-facility')).toBe('chc-chp')
    const chips = [...base.querySelectorAll('[data-cap]')]
    expect(chips).toHaveLength(Object.keys(demoDecision.required_capability).length)
    expect(chips.filter((s) => s.getAttribute('data-cap') === 'no')).toHaveLength(demoDecision.baseline.missing.length)
    expect(base.getAttribute('aria-label')).toContain('114.5')
    const rec = container.querySelector('li[data-role="recommendation"]')!
    expect(rec.querySelectorAll('[data-cap="no"]')).toHaveLength(0)
    expect(rec.getAttribute('aria-label')).toContain('58.1')
  })
})

describe('TimelineStrip', () => {
  it('draws segment widths proportional to minutes, and the 60-minute rule at its offset', () => {
    const { container } = render(<TimelineStrip decision={demoDecision} />)
    const scale = Math.max(140, demoDecision.baseline.path_min, demoDecision.recommendation.path_min)
    const pct = (el: Element | null, attr: string) => parseFloat(el!.getAttribute(attr)!)
    const base = container.querySelector('[data-side="baseline"]')!
    demoDecision.baseline.timeline.forEach((s) => {
      const rect = base.querySelector(`rect[data-key="${s.key}"]`)
      expect(pct(rect, 'width')).toBeCloseTo((s.min / scale) * 100, 6)
    })
    const rule = container.querySelector('[data-rule="60"]')
    expect(pct(rule, 'x1')).toBeCloseTo((demoDecision.golden_hour_min / scale) * 100, 6)
    // the transferred path ends past the rule; GH60's ends inside it
    const tick = (side: string) => pct(container.querySelector(`[data-side="${side}"] [data-tick]`), 'x1')
    expect(tick('baseline')).toBeGreaterThan(pct(rule, 'x1'))
    expect(tick('chosen')).toBeLessThan(pct(rule, 'x1'))
  })
})

describe('GhcrFigures: 84% never renders without 52%', () => {
  it('renders both figures in the same component', () => {
    const { getByTestId } = render(<GhcrFigures impact={impact} sensitivity={sensitivity} />)
    const text = getByTestId('ghcr').textContent!
    expect(text).toContain('84.0')
    expect(text).toContain('52.0')
    expect(text).toContain('26.0')
  })

  it('withholds the GH60 figure when the stale-data figure is missing', () => {
    const partial = { ...sensitivity, sensitivity: sensitivity.sensitivity.filter((r) => r.capability_error_rate !== 0.3) }
    for (const s of [undefined, partial]) {
      const { getByTestId, unmount } = render(<GhcrFigures impact={impact} sensitivity={s} />)
      const text = getByTestId('ghcr').textContent!
      expect(text).not.toContain('84.0')
      expect(text).not.toContain('52.0')
      unmount()
    }
  })
})
