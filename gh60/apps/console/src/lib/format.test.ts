import { describe, expect, it } from 'vitest'
import { hour, km, minutes, percent, probability, share } from './format'
import { pointAtKm } from './geo'
import { verdict } from './verdict'
import { demoDecision } from '../test/fixtures'

describe('format: rounding never flatters', () => {
  it('keeps one decimal for minutes and percentages', () => {
    expect(minutes(43.1)).toBe('43.1')
    expect(minutes(43.1)).not.toMatch(/^4[0-5]$/)
    expect(percent(84)).toBe('84.0')
    expect(percent(52)).toBe('52.0')
    expect(km(2.8)).toBe('2.8')
  })
  it('keeps two decimals for probabilities', () => {
    expect(probability(0.684)).toBe('0.68')
    expect(probability(0.05)).toBe('0.05')
    expect(probability(0.95)).toBe('0.95')
  })
  it('renders a missing value as a dash, never as zero', () => {
    expect(minutes(null)).toBe('—')
    expect(minutes(undefined)).toBe('—')
    expect(probability(Number.NaN)).toBe('—')
  })
  it('does not print negative zero, and formats shares and hours', () => {
    expect(minutes(-0.01)).toBe('0.0')
    expect(share(0.91)).toBe('91.0')
    expect(hour(2)).toBe('02:00')
  })
})

describe('verdict', () => {
  it('states the demo case from the two API figures', () => {
    const v = verdict(demoDecision)
    expect(v).toEqual({ kind: 'differs', baseline: 'CHC Cheepurupalli', closer: '17.1', slower: '56.4' })
  })
  it('says plainly when GH60 agrees', () => {
    expect(verdict({ ...demoDecision, agrees_with_current_practice: true })).toEqual({ kind: 'agrees' })
  })
})

describe('geo', () => {
  const anchors = [
    { name: 'a', km: 0, lat: 0, lon: 0 },
    { name: 'b', km: 10, lat: 10, lon: 20 },
  ]
  it('interpolates along the corridor and clamps at its ends', () => {
    expect(pointAtKm(anchors, 5)).toEqual([10, 5])
    expect(pointAtKm(anchors, -3)).toEqual([0, 0])
    expect(pointAtKm(anchors, 99)).toEqual([20, 10])
  })
})
