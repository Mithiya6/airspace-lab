import { KIND_STYLE, RESTRICTION_HEX } from './style.ts'

const ROWS = [
  { kind: 'stadium', label: 'Stadium, 3 NM during events' },
  { kind: 'sua', label: 'Special-use airspace, security area' },
] as const

export function RestrictionsLegend() {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-xs text-fg-muted">FAA charted restrictions</figcaption>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ROWS.map(({ kind, label }) => (
          <li key={kind} className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-0 w-6 shrink-0 border-t-2"
              style={{ borderColor: RESTRICTION_HEX, borderTopStyle: KIND_STYLE[kind].dashed ? 'dashed' : 'solid' }}
            />
            <span>{label}</span>
          </li>
        ))}
      </ul>
      {/* The data says when these may apply, never whether they apply now. */}
      <p className="m-0 text-xs text-fg-faint">Part-time or event-based: shown whether active or not.</p>
    </figure>
  )
}
