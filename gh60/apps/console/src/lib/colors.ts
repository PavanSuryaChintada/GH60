// SVG takes the CSS variables (so print can swap them); MapLibre cannot read
// CSS variables, so the map gets the same docs/DESIGN.md values as hex.
export type Tone =
  | 'paper' | 'surface' | 'surface-2' | 'rule' | 'rule-strong'
  | 'ink' | 'ink-2' | 'ink-3'
  | 'outside' | 'marginal' | 'within' | 'chosen' | 'baseline'

export const svg = (t: Tone) => `rgb(var(--${t}))`

export const HEX = {
  paper: '#FFFFFF',
  ink3: '#A8A29E',
  outside: '#B42318',
  marginal: '#B54708',
  within: '#15803D',
  chosen: '#1E40AF',
  baseline: '#78716C',
} as const

/** DESIGN.md: DEFINITIVE is within <= 60, marginal 60-75, outside above. */
export function definitiveTone(min: number, goldenHour: number): Tone {
  if (min <= goldenHour) return 'within'
  if (min <= goldenHour + 15) return 'marginal'
  return 'outside'
}
