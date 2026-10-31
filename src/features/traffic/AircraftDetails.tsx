import type { Aircraft } from '@common/aircraft.ts'
import { formatAltitude, formatGroundSpeed, formatTrack, formatVerticalRate } from './format.ts'
import { useAircraftSelection } from './selectionStore.ts'
import { useTraffic } from './useTraffic.ts'

function rows(a: Aircraft): [label: string, value: string | null][] {
  return [
    ['Callsign', a.callsign],
    ['Registration', a.registration],
    ['Type', a.typeCode],
    ['ICAO address', a.icao24],
    ['Altitude', formatAltitude(a)],
    ['Ground speed', formatGroundSpeed(a)],
    ['Track', formatTrack(a)],
    ['Vertical rate', formatVerticalRate(a)],
    ['Position', `${a.position[1].toFixed(4)}, ${a.position[0].toFixed(4)}`],
  ]
}

export function AircraftDetails() {
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const { data } = useTraffic()
  const aircraft = data?.aircraft.find((a) => a.icao24 === selectedId)

  if (!aircraft) {
    return <p className="text-fg-muted">This aircraft is no longer being tracked.</p>
  }

  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      {rows(aircraft).map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-fg-muted">{label}</dt>
          <dd className={value === null ? 'text-fg-muted' : 'font-mono'}>{value ?? 'Unknown'}</dd>
        </div>
      ))}
    </dl>
  )
}
