import type { ReactNode } from 'react'

// Line icons, drawn here so they share one stroke and square ends with the rest of
// the design (docs/DESIGN.md): no icon library, no rounded cartoon style.
const PATHS = {
  pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  hospital: <><path d="M3 3h18v18H3z" /><path d="M12 7v10M7 12h10" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  drop: <path d="M12 3c-3.5 5-6 8.2-6 11a6 6 0 0 0 12 0c0-2.8-2.5-6-6-11z" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  cross: <path d="M6 6l12 12M18 6L6 18" />,
  alert: <><path d="M12 3L2 21h20L12 3z" /><path d="M12 10v5M12 18v.5" /></>,
  road: <path d="M8 3L5 21M16 3l3 18M12 4v2M12 11v2M12 18v2" />,
  bell: <path d="M6 17v-6a6 6 0 0 1 12 0v6l2 2H4l2-2zM10 21h4" />,
  bars: <path d="M4 20h16M7 16v-5M12 16V6M17 16V9" />,
  book: <path d="M12 6v14M4 5h5a3 3 0 0 1 3 3 3 3 0 0 1 3-3h5v13h-5a3 3 0 0 0-3 2 3 3 0 0 0-3-2H4z" />,
  timelines: <path d="M3 8h11M3 16h18M14 5v6M21 13v6" />,
  home: <path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6" />,
  list: <path d="M9 6h12M9 12h12M9 18h12M4 6h1M4 12h1M4 18h1" />,
  question: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.5V14M12 17v.5" /></>,
  ambulance: <><path d="M2 6h11v10H2zM13 9h4l4 4v3h-8M7.5 8.5v5M5 11h5" /><circle cx="6" cy="18" r="1.5" /><circle cx="17" cy="18" r="1.5" /></>,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

/** Decorative: the words beside it carry the meaning, so it is hidden from screen readers. */
export function Icon({ name, size = 16, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.75} strokeLinecap="square" strokeLinejoin="miter" className={`shrink-0 ${className}`}>
      {PATHS[name]}
    </svg>
  )
}
