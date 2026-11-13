import type { AltimeterReading } from '@common/altitude.ts'
import type { AircraftPosition } from '@common/airspaceQuery.ts'
import type { ReactNode } from 'react'
import { FactList } from '../../shared/ui/FactList.tsx'
import { zoneLabel } from './format.ts'
import { useAirspace } from './useAirspace.ts'
import { useZonesAt } from './useZonesAt.ts'

type AircraftAirspaceProps = Readonly<{
  position: AircraftPosition
  altimeter?: AltimeterReading | null
}>

export function AircraftAirspace({ position, altimeter = null }: AircraftAirspaceProps) {
  const { isPending, isError } = useAirspace()
  const zones = useZonesAt(altimeter)(position)

  let answer: ReactNode
  if (isPending) answer = <span className="text-fg-muted">Checking…</span>
  else if (isError) answer = <span className="text-fg-muted">Unavailable</span>
  else if (zones.length === 0) answer = 'Outside Class B, C and D'
  else answer = zones.map((zone) => <span key={zone.id} className="block">{zoneLabel(zone)}</span>)

  const showAltitudeNote = !position.onGround && position.altitudeM !== null

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3.5">
      <FactList facts={[{ label: 'Airspace', value: answer }]} />
      {showAltitudeNote && (
        <p className="m-0 text-xs text-fg-faint">
          {altimeter
            ? `MSL (QNH from ${altimeter.icao}).`
            : 'Approximate: aircraft report pressure altitude, which can differ from true altitude by a few hundred feet.'}
        </p>
      )}
    </div>
  )
}
