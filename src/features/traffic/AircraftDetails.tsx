import { ALTITUDE_BANDS, altitudeBand } from './altitude.ts'
import { formatAltitude, formatGroundSpeed, formatTrack, formatVerticalRate } from './format.ts'
import { useSelectedAircraft } from './useSelectedAircraft.ts'

function Value({ value }: { value: string | null }) {
  return value === null ? <span className="text-fg-muted">—</span> : <>{value}</>
}

export function AircraftDetails() {
  const aircraft = useSelectedAircraft()

  if (!aircraft) {
    return <p className="text-fg-muted">This aircraft is no longer being tracked.</p>
  }

  const band = ALTITUDE_BANDS.find((b) => b.band === altitudeBand(aircraft))?.label ?? null
  const [lng, lat] = aircraft.position
  const headline = [
    ['Altitude', formatAltitude(aircraft)],
    ['Speed', formatGroundSpeed(aircraft)],
    ['Track', formatTrack(aircraft)],
  ] as const
  const facts = [
    ['Vertical rate', formatVerticalRate(aircraft)],
    ['Altitude band', band],
    ['Position', `${lat.toFixed(4)}, ${lng.toFixed(4)}`],
  ] as const

  return (
    <div className="flex flex-col gap-4">
      <p className="text-fg-muted">
        <span className="font-mono">{aircraft.typeCode ?? 'Unknown type'}</span> ·{' '}
        <span className="font-mono">{aircraft.registration ?? '—'}</span> · ICAO{' '}
        <span className="font-mono">{aircraft.icao24}</span>
      </p>

      {/* Columns size to their values, so "45,000 ft" or "On ground" never wraps in the 320 px panel. */}
      <dl className="m-0 grid grid-cols-[auto_auto_auto] rounded-control bg-canvas">
        {headline.map(([label, value], i) => (
          <div key={label} className={`px-3 py-2 ${i > 0 ? 'border-s border-line' : ''}`}>
            <dt className="text-xs text-fg-muted">{label}</dt>
            <dd className="m-0 whitespace-nowrap font-mono text-base tabular-nums">
              <Value value={value} />
            </dd>
          </div>
        ))}
      </dl>

      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="m-0 text-end font-mono tabular-nums">
              <Value value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
