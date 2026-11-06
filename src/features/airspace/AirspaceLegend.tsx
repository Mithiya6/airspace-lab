import { CLASS_STYLE, ZONE_CLASSES } from './style.ts'

export function AirspaceLegend() {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-xs text-fg-muted">Class B, C and D around airports</figcaption>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ZONE_CLASSES.map((zoneClass) => {
          const { hex, dashed, label } = CLASS_STYLE[zoneClass]
          return (
            <li key={zoneClass} className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-0 w-6 shrink-0 border-t-2"
                style={{ borderColor: hex, borderTopStyle: dashed ? 'dashed' : 'solid' }}
              />
              <span>{label}</span>
            </li>
          )
        })}
      </ul>
      {/* Scope, so "outside" is never read as "allowed": these are not the only rules that apply. */}
      <p className="m-0 text-xs text-fg-faint">
        Not shown: Class E and terrain. TFRs and other restrictions have their own layers.
      </p>
    </figure>
  )
}
