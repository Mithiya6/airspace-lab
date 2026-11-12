import { ALTITUDE_BANDS, BAND_HEX } from './altitude.ts'

export function AltitudeLegend() {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="text-xs text-fg-muted">Aircraft colour shows altitude above sea level (MSL)</figcaption>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ALTITUDE_BANDS.map(({ band, label }) => (
          <li key={band} className="flex items-center gap-2.5">
            <span aria-hidden="true" className="h-2 w-6 shrink-0 rounded-full" style={{ background: BAND_HEX[band] }} />
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
