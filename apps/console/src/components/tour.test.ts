import { describe, expect, it } from 'vitest'
import { placeCard } from './Tour'

const VW = 1366, VH = 640, W = 360, H = 260
const box = (top: number, left: number, right: number, bottom: number) => ({ top, left, right, bottom })
const overlaps = (r: ReturnType<typeof box>, p: { top: number; left: number }) =>
  p.left < r.right && p.left + W > r.left && p.top < r.bottom && p.top + H > r.top

describe('tour card placement', () => {
  it('goes below a short target', () => {
    const r = box(100, 200, 500, 200)
    const p = placeCard(r, W, H, VW, VH)
    expect(p.top).toBe(212)
    expect(overlaps(r, p)).toBe(false)
  })

  it('goes beside a tall panel on the right, not over it (the destinations case)', () => {
    const r = box(350, 985, 1366, 640)
    const p = placeCard(r, W, H, VW, VH)
    expect(overlaps(r, p)).toBe(false)
  })

  it('stays on screen when the target fills it', () => {
    const p = placeCard(box(0, 0, VW, VH), W, H, VW, VH)
    expect(p.top).toBeGreaterThanOrEqual(8)
    expect(p.left).toBeGreaterThanOrEqual(8)
    expect(p.top + H).toBeLessThanOrEqual(VH - 8)
    expect(p.left + W).toBeLessThanOrEqual(VW - 8)
  })
})
