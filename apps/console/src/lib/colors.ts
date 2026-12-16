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

/** The five meanings colour carries everywhere, in words, with the Tailwind classes for each
 *  (written out in full so Tailwind finds them). The colour key on every page lists these. */
export type Meaning = 'chosen' | 'baseline' | 'within' | 'outside' | 'marginal'
export const MEANING: Record<Meaning, { name: string; word: string; text: string; bg: string; border: string; tint: string }> = {
  chosen: { name: 'Blue', word: 'GH60: its answer and its actions', text: 'text-chosen', bg: 'bg-chosen', border: 'border-chosen', tint: 'bg-chosen/5' },
  baseline: { name: 'Grey', word: 'Today: the nearest hospital', text: 'text-baseline', bg: 'bg-baseline', border: 'border-baseline', tint: 'bg-baseline/5' },
  within: { name: 'Green', word: 'In time, available, done', text: 'text-within', bg: 'bg-within', border: 'border-within', tint: 'bg-within/5' },
  outside: { name: 'Red', word: 'Too late, missing, the problem', text: 'text-outside', bg: 'bg-outside', border: 'border-outside', tint: 'bg-outside/5' },
  marginal: { name: 'Amber', word: 'Careful: out-of-date data, demo only', text: 'text-marginal', bg: 'bg-marginal', border: 'border-marginal', tint: 'bg-marginal/5' },
}
