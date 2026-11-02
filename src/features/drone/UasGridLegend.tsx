import { CEILING_BANDS, CEILING_STYLE } from './style.ts'

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

type UasGridLegendProps = Readonly<{
  /** The grid's effective date (YYYY-MM-DD), once loaded. */
  effective: string | null
}>

export function UasGridLegend({ effective }: UasGridLegendProps) {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-xs text-fg-muted">
        Heights above ground up to which LAANC can authorize a drone. Not permission to fly.
      </figcaption>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {CEILING_BANDS.map((band) => {
          const { hex, fillAlpha, label } = CEILING_STYLE[band]
          return (
            <li key={band} className="flex items-center gap-2.5">
              {/* Twice the map's tint: at 7-20 % a swatch this small would vanish on the panel surface. */}
              <span
                aria-hidden="true"
                className="size-3.5 shrink-0 rounded-[3px] border"
                style={{ borderColor: hex, backgroundColor: `color-mix(in srgb, ${hex} ${fillAlpha * 200}%, transparent)` }}
              />
              <span>{label}</span>
            </li>
          )
        })}
      </ul>
      <p className="m-0 text-xs text-fg-faint">
        FAA UAS facility maps{effective && `, effective ${date.format(new Date(effective))}`}. Numbers show when
        zoomed in.
      </p>
    </figure>
  )
}
