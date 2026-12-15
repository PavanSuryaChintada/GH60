import { useConstants } from '../api/hooks'
import type { Constants } from '../api/types'
import { HelpTip } from '../components/HelpTip'
import { Missing, ScreenTitle } from '../components/ui'
import { count, minutes, probability } from '../lib/format'
import { inline, Markdown } from '../lib/markdown'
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

export function MethodScreen() {
  const constants = useConstants()
  return (
    <div className="p-6">
      <ScreenTitle sub="The model, every constant, and where it fails. Rendered from docs/METHOD.md and docs/LIMITS.md, unedited.">
        Method and limits
      </ScreenTitle>
      <div className="grid gap-px bg-rule xl:grid-cols-2">
        <section aria-label="Method" className="panel p-6">
          <div className="mb-2 flex justify-end"><HelpTip k="method" /></div>
          <Missing error={constants.error} />
          <Markdown source={methodDoc} slots={constants.data ? { Constants: <ConstantsTable c={constants.data} /> } : {}} />
        </section>
        <section aria-label="Limits" data-tour="limits" className="panel p-6">
          <div className="mb-2 flex justify-end"><HelpTip k="limits" /></div>
          <Markdown source={limitsDoc} />
        </section>
      </div>
    </div>
  )
}
