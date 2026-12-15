import type { Config } from 'tailwindcss'

// docs/DESIGN.md is the whole palette. theme.colors is REPLACED, not extended,
// so Tailwind's default palette (blue-500, red-400, ...) does not exist here.
// Colours are CSS variables so the print stylesheet can swap in print-safe values.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      paper: v('paper'),
      surface: v('surface'),
      'surface-2': v('surface-2'),
      rule: v('rule'),
      'rule-strong': v('rule-strong'),
      ink: v('ink'),
      'ink-2': v('ink-2'),
      'ink-3': v('ink-3'),
      outside: v('outside'),
      marginal: v('marginal'),
      within: v('within'),
      chosen: v('chosen'),
      baseline: v('baseline'),
    },
    fontFamily: {
      sans: ['"IBM Plex Sans"', 'sans-serif'],
      cond: ['"IBM Plex Sans Condensed"', '"IBM Plex Sans"', 'sans-serif'],
      mono: ['"IBM Plex Mono"', 'monospace'],
    },
    borderRadius: { none: '0', DEFAULT: '2px' },
    boxShadow: { none: 'none' },
    screens: { md: '900px', xl: '1280px' },
    extend: {},
  },
  plugins: [],
} satisfies Config
