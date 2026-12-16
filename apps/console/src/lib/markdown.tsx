import type { ReactNode } from 'react'

// A deliberately small Markdown renderer for docs/METHOD.md and docs/LIMITS.md,
// so the method and limits screen shows those documents verbatim rather than a
// softer paraphrase. Handles what those files use: headings, paragraphs, lists,
// tables, fenced code, blockquotes, rules, and inline code/bold/italic/links.

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|(?<![\w*])\*[^*\s][^*]*\*(?![\w*])|(?<!\w)_[^_\s][^_]*_(?!\w)|\[[^\]]+\]\([^)\s]+\))/g

export function inline(text: string): ReactNode[] {
  return text.split(INLINE).filter((t) => t !== '').map((t, i) => {
    if (t.startsWith('`') && t.endsWith('`') && t.length > 1) return <code key={i} className="num bg-surface-2 px-0.5 text-[0.92em]">{t.slice(1, -1)}</code>
    if (t.startsWith('**') && t.endsWith('**')) return <strong key={i} className="font-semibold">{inline(t.slice(2, -2))}</strong>
    if (/^\*[^*].*\*$/.test(t) || /^_[^_].*_$/.test(t)) return <em key={i}>{inline(t.slice(1, -1))}</em>
    const link = t.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)
    if (link) return <a key={i} href={link[2]} className="underline underline-offset-2" target="_blank" rel="noreferrer">{link[1]}</a>
    return t
  })
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
const numeric = (c: string) => /^(\*\*)?[-+×~]?\d/.test(c)

export const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** The `##` headings of a document, for a contents list. */
export const headings = (source: string) => [...source.matchAll(/^## (.+?)\r?$/gm)].map((m) => m[1].trim())

/** `slots` replaces the first table after a heading with the given node. With
 *  `idPrefix`, each `##` heading gets the id `${idPrefix}-${slug}`; `marker` is set
 *  before each `##` heading. */
export function Markdown({ source, slots = {}, idPrefix, marker }:
  { source: string; slots?: Record<string, ReactNode>; idPrefix?: string; marker?: ReactNode }) {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const out: ReactNode[] = []
  let pendingSlot: string | null = null
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const k = out.length
    if (line.startsWith('```')) {
      const body: string[] = []
      for (i++; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i])
      i++
      out.push(<pre key={k} className="num my-3 overflow-x-auto border border-rule bg-surface-2 p-3 text-[12px] leading-relaxed">{body.join('\n')}</pre>)
      continue
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      const text = h[2]
      pendingSlot = text in slots ? text : null
      if (h[1].length === 1) out.push(<h2 key={k} className="mb-2 font-cond text-[17px] font-semibold leading-snug">{inline(text)}</h2>)
      else if (h[1].length === 2) out.push(
        <h3 key={k} id={idPrefix && `${idPrefix}-${slug(text)}`} className="mb-1 mt-8 flex scroll-mt-4 items-center gap-2 border-b border-rule pb-1 text-[15px] font-semibold">
          {marker}<span>{inline(text)}</span>
        </h3>)
      else out.push(<h4 key={k} className="mb-1 mt-3 text-[13px] font-semibold">{inline(text)}</h4>)
      i++
      continue
    }
    if (/^-{3,}\s*$/.test(line)) { i++; continue } // section rules: headings already divide
    if (line.startsWith('|')) {
      const rows: string[] = []
      for (; i < lines.length && lines[i].startsWith('|'); i++) rows.push(lines[i])
      if (pendingSlot) {
        out.push(<div key={k}>{slots[pendingSlot]}</div>)
        pendingSlot = null
        continue
      }
      const [head, , ...body] = rows
      out.push(
        <div key={k} className="my-3 overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead><tr className="bg-surface-2 text-left">{cells(head).map((c, j) => (
              <th key={j} scope="col" className={`label px-2 py-1 ${body.every((r) => numeric(cells(r)[j] ?? '')) ? 'text-right' : ''}`}>{inline(c)}</th>
            ))}</tr></thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri} className="border-b border-rule">
                  {cells(r).map((c, j) => <td key={j} className={`px-2 py-1 align-top ${numeric(c) ? 'num whitespace-nowrap text-right' : ''}`}>{inline(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      for (; i < lines.length && (/^\s*[-*]\s+/.test(lines[i]) || /^\s{2,}\S/.test(lines[i])); i++) {
        if (/^\s*[-*]\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*[-*]\s+/, ''))
        else items[items.length - 1] += ' ' + lines[i].trim()
      }
      out.push(<ul key={k} className="my-2 list-disc space-y-1 pl-5">{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>)
      continue
    }
    if (line.startsWith('>')) {
      const body: string[] = []
      for (; i < lines.length && lines[i].startsWith('>'); i++) body.push(lines[i].replace(/^>\s?/, ''))
      out.push(<blockquote key={k} className="my-3 border-l-2 border-rule-strong pl-3 text-ink-2">{inline(body.join(' '))}</blockquote>)
      continue
    }
    if (line.trim() === '') { i++; continue }
    const para: string[] = []
    for (; i < lines.length && lines[i].trim() !== '' && !/^(#|```|\||>|\s*[-*]\s|-{3,})/.test(lines[i]); i++) para.push(lines[i].trim())
    out.push(<p key={k} className="my-2">{inline(para.join(' '))}</p>)
  }
  return <div className="max-w-[78ch] text-[14px] leading-normal">{out}</div>
}
