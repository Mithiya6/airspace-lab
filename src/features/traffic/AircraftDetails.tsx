import type { AltimeterReading } from '@common/altitude.ts'
import { mslAltitudeM } from '@common/altitude.ts'
import { metresToFeet } from '@common/units.ts'
import type { ReactNode } from 'react'
import { FactList } from '../../shared/ui/FactList.tsx'
import { FigureStrip } from '../../shared/ui/FigureStrip.tsx'
import { ALTITUDE_BANDS, altitudeBand } from './altitude.ts'
import { formatAltitude, formatGroundSpeed, formatTrack, formatVerticalRate } from './format.ts'
import { useSelectedAircraft } from './useSelectedAircraft.ts'

const SHOW_BOTH_FT = 50
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

function Value({ value }: { value: string | null }) {
  return value === null ? <span className="text-fg-muted">—</span> : <>{value}</>
}

type AircraftDetailsProps = Readonly<{
  extra?: ReactNode
  altimeter?: AltimeterReading | null
}>

export function AircraftDetails({ extra, altimeter = null }: AircraftDetailsProps) {
  const aircraft = useSelectedAircraft()

  if (!aircraft) {
    return <p className="text-fg-muted">This aircraft is no longer being tracked.</p>
  }

  const band = ALTITUDE_BANDS.find((b) => b.band === altitudeBand(aircraft))?.label ?? null
  const [lng, lat] = aircraft.position

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-fg-muted">
        <span className="font-mono">{aircraft.typeCode ?? 'Unknown type'}</span> ·{' '}
        <span className="font-mono">{aircraft.registration ?? '—'}</span> · ICAO{' '}
        <span className="font-mono">{aircraft.icao24}</span>
      </p>

      <FigureStrip
        figures={[
          { label: 'Altitude', value: <AltitudeValue aircraft={aircraft} altimeter={altimeter} /> },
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

function AltitudeValue({
  aircraft,
  altimeter,
}: {
  aircraft: NonNullable<ReturnType<typeof useSelectedAircraft>>
  altimeter: AltimeterReading | null
}) {
  const pressure = formatAltitude(aircraft)
  if (pressure === null || aircraft.onGround || aircraft.altitudeM === null || altimeter === null) {
    return <Value value={pressure} />
  }

  const mslM = mslAltitudeM(aircraft.altitudeM, altimeter)
  if (mslM === null) return <Value value={pressure} />

  const pressureFt = metresToFeet(aircraft.altitudeM)
  const mslFt = metresToFeet(mslM)
  if (Math.abs(mslFt - pressureFt) <= SHOW_BOTH_FT) {
    return <Value value={`${whole.format(Math.round(mslFt))} ft MSL`} />
  }

  return (
    <span className="flex flex-col">
      <span>{whole.format(Math.round(mslFt))} ft MSL</span>
      <span className="text-xs font-normal text-fg-muted">{whole.format(Math.round(pressureFt))} ft pressure</span>
    </span>
  )
}
