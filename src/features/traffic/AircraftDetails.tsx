import type { ReactNode } from 'react'
import { FactList } from '../../shared/ui/FactList.tsx'
import { FigureStrip } from '../../shared/ui/FigureStrip.tsx'
import { ALTITUDE_BANDS, altitudeBand } from './altitude.ts'
import { formatAltitude, formatGroundSpeed, formatTrack, formatVerticalRate } from './format.ts'
import { useSelectedAircraft } from './useSelectedAircraft.ts'

function Value({ value }: { value: string | null }) {
  return value === null ? <span className="text-fg-muted">—</span> : <>{value}</>
}

type AircraftDetailsProps = Readonly<{
  /** Extra rows from other features (e.g. airspace), passed in by the dashboard. */
  extra?: ReactNode
}>

export function AircraftDetails({ extra }: AircraftDetailsProps) {
  const aircraft = useSelectedAircraft()

  if (!aircraft) {
    return <p className="text-fg-muted">This aircraft is no longer being tracked.</p>
  }

  const band = ALTITUDE_BANDS.find((b) => b.band === altitudeBand(aircraft))?.label ?? null
  const [lng, lat] = aircraft.position

  return (
    <div className="flex flex-col gap-4">
      {/* Identifiers are codes, so they keep the mono face; the words between them do not. */}
      <p className="text-xs text-fg-muted">
        <span className="font-mono">{aircraft.typeCode ?? 'Unknown type'}</span> ·{' '}
        <span className="font-mono">{aircraft.registration ?? '—'}</span> · ICAO{' '}
        <span className="font-mono">{aircraft.icao24}</span>
      </p>

      <FigureStrip
        figures={[
          { label: 'Altitude', value: <Value value={formatAltitude(aircraft)} /> },
          { label: 'Speed', value: <Value value={formatGroundSpeed(aircraft)} /> },
          { label: 'Track', value: <Value value={formatTrack(aircraft)} /> },
        ]}
      />

      <FactList
        facts={[
          { label: 'Vertical rate', value: <Value value={formatVerticalRate(aircraft)} /> },
          { label: 'Altitude band', value: <Value value={band} /> },
          { label: 'Position', value: `${lat.toFixed(4)}, ${lng.toFixed(4)}` },
        ]}
      />

      {extra}
    </div>
  )
}
