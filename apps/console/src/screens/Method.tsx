import { useConstants } from '../api/hooks'
import type { Constants } from '../api/types'
import { Missing, ScreenTitle, Section } from '../components/ui'
import { count, minutes, probability } from '../lib/format'
import { headings, inline, Markdown, slug } from '../lib/markdown'
import methodDoc from '../../../../docs/METHOD.md?raw'
import limitsDoc from '../../../../docs/LIMITS.md?raw'

/** Basis for each constant, read from the constants table in docs/METHOD.md so
 *  the justification is the document's own words. */
function basisFromMethod(doc: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of doc.split(/\r?\n/)) {
    const m = line.match(/^\|\s*`([A-Z_]+)`\s*\|[^|]*\|\s*(.*?)\s*\|\s*$/)
    if (m) out[m[1]] = m[2]
  }
  return out
}

const BASIS = basisFromMethod(methodDoc)

type Row = { name: string; value: string; unit: string }

function rows(c: Constants): Row[] {
  const f = minutes // one decimal, the same rule as every other figure
  return [
    { name: 'GOLDEN_HOUR_MIN', value: f(c.golden_hour_min), unit: 'min' },
    { name: 'T_CALL_TO_DISPATCH', value: f(c.t_call_to_dispatch), unit: 'min' },
    { name: 'T_SCENE_BASE', value: f(c.t_scene_base), unit: 'min' },
    { name: 'T_SCENE_ENTRAPMENT', value: `+${f(c.t_scene_entrapment)}`, unit: 'min' },
    { name: 'T_HANDOVER', value: f(c.t_handover), unit: 'min' },
    { name: 'T_STABILISE', value: `${f(c.t_stabilise_min)}–${f(c.t_stabilise_max)}`, unit: 'min' },
    { name: 'V_HIGHWAY', value: f(c.v_highway), unit: 'km/h' },
    { name: 'V_FEEDER', value: f(c.v_feeder), unit: 'km/h' },
    { name: 'NIGHT_SPEED_FACTOR', value: `×${probability(c.night_speed_factor)}`, unit: '' },
    { name: 'RAIN_SPEED_FACTOR', value: `×${probability(c.rain_speed_factor)}`, unit: '' },
    { name: 'AMBULANCE_BASES_KM', value: c.ambulance_bases_km.map(count).join(', '), unit: 'km' },
  ]
}

function ConstantsTable({ c }: { c: Constants }) {
  return (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <caption className="label pb-1 text-left">Served live by GET /api/constants</caption>
        <thead>
          <tr className="bg-surface-2 text-left">
            <th scope="col" className="label px-2 py-1">Constant</th>
            <th scope="col" className="label px-2 py-1 text-right">Value</th>
            <th scope="col" className="label px-2 py-1">Basis and how to attack it</th>
          </tr>
        </thead>
        <tbody>
          {rows(c).map((r) => (
            <tr key={r.name} className="border-b border-rule">
              <td className="num px-2 py-1 align-top text-[12px]">{r.name}</td>
              <td className="whitespace-nowrap px-2 py-1 text-right align-top">
                <span className="num">{r.value}</span>{r.unit && <span className="unit ml-0.5">{r.unit}</span>}
              </td>
              <td className="px-2 py-1 align-top">
                {r.name === 'GOLDEN_HOUR_MIN'
                  ? 'The golden hour, defined in statute by Section 2(12-A) of the Motor Vehicles Act.'
                  : BASIS[r.name] ? inline(BASIS[r.name]) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const toc = [
  { id: 'method', title: 'Method', items: headings(methodDoc), limit: false },
  { id: 'limits', title: 'Where it fails', items: headings(limitsDoc), limit: true },
]

/** A small red square: this section is a limit, a place where GH60 fails. */
const failMark = <span aria-hidden className="h-2.5 w-2.5 shrink-0 bg-outside" />

export function MethodScreen() {
  const constants = useConstants()
  return (
    <div className="p-4 md:p-6">
      <ScreenTitle sub="The model, every constant, and where it fails. Rendered from docs/METHOD.md and docs/LIMITS.md, unedited.">
        Method and limits
      </ScreenTitle>
      <div className="grid gap-x-10 gap-y-8 md:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Contents" className="hidden self-start border-l-2 border-rule pl-4 md:sticky md:top-0 md:block">
          {toc.map((g) => (
            <div key={g.id} className="mb-5">
              <a href={`#${g.id}-top`} className={`label hover:underline ${g.limit ? '!text-outside' : ''}`}>{g.title}</a>
              <ol className="mt-1.5 space-y-1 text-[13px] leading-snug">
                {g.items.map((t) => (
                  <li key={t}>
                    <a href={`#${g.id}-${slug(t)}`} className="flex items-start gap-2 text-ink-2 hover:text-ink hover:underline">
                      {g.limit && <span aria-hidden className="mt-[5px] h-2 w-2 shrink-0 bg-outside" />}{t}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </nav>
        <div className="max-w-[86ch] space-y-14">
          <Section title="Method" help="method" aria-label="Method" id="method-top" className="scroll-mt-4">
            <Missing error={constants.error} />
            <Markdown source={methodDoc} idPrefix="method" slots={constants.data ? { Constants: <ConstantsTable c={constants.data} /> } : {}} />
          </Section>
          <Section title={<span className="!text-outside">Where it fails</span>} help="limits" aria-label="Limits" data-tour="limits" id="limits-top"
            className="scroll-mt-4 border-l-4 border-outside pl-4 md:pl-6">
            <Markdown source={limitsDoc} idPrefix="limits" marker={failMark} />
          </Section>
        </div>
      </div>
    </div>
  )
}
