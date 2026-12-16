import type { Metar } from '@common/weather.ts'
import type { ReactNode } from 'react'
import type { LoadState } from '../../shared/loadState.ts'
import { useNow } from '../../shared/hooks/useNow.ts'
import { FactList } from '../../shared/ui/FactList.tsx'
import { FigureStrip } from '../../shared/ui/FigureStrip.tsx'
import {
  formatAirportKind,
  formatAirportUse,
  formatAltimeter,
  formatClouds,
  formatElevationFt,
  formatFlightCategory,
  formatObservedAt,
  formatTemperature,
  formatVisibility,
  formatWind,
} from './format.ts'
import { useSelectedAirport } from './useSelectedAirport.ts'

type AirportDetailsProps = Readonly<{
  weather: LoadState<Metar | null>
  nowMs?: number
}>

function Value({ value }: { value: string }) {
  return value === '—' ? <span className="text-fg-muted">—</span> : <>{value}</>
}

const METAR_CLOCK_MS = 30_000

const CATEGORY_CLASS: Record<Exclude<Metar['flightCategory'], null>, string> = {
  VFR: 'bg-live/20 text-live',
  MVFR: 'bg-accent/20 text-accent',
  IFR: 'bg-warn-fg/20 text-warn-fg',
  LIFR: 'bg-danger/20 text-danger',
}

export function AirportDetails({ weather, nowMs }: AirportDetailsProps) {
  const airport = useSelectedAirport()
  const ticking = useNow(METAR_CLOCK_MS)
  const clockMs = nowMs ?? ticking

  if (!airport) {
    return <p className="text-fg-muted">This airfield is not in the current airport data.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <FactList
        facts={[
          { label: 'Kind', value: formatAirportKind(airport.kind) },
          { label: 'Use', value: formatAirportUse(airport) },
          { label: 'Status', value: airport.operational ? 'Operational' : 'Closed indefinitely' },
          { label: 'Elevation', value: formatElevationFt(airport.elevationM) },
          { label: 'City', value: airport.city ?? '—' },
          ...(airport.icao ? [{ label: 'ICAO', value: <span className="font-mono">{airport.icao}</span> }] : []),
        ]}
      />

      <WeatherBlock weather={weather} nowMs={clockMs} />
    </div>
  )
}

function WeatherBlock({ weather, nowMs }: Readonly<{ weather: LoadState<Metar | null>; nowMs: number }>) {
  if (weather.status === 'pending') return <p className="m-0 text-fg-muted">Loading weather…</p>
  if (weather.status === 'error') return <p className="m-0 text-danger">Weather unavailable.</p>
  if (weather.data === null) return <p className="m-0 text-fg-muted">No weather station at this airport.</p>

  const metar = weather.data
  const observed = formatObservedAt(metar, nowMs)

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <h3 className="m-0 text-xs font-medium text-fg-muted">Latest METAR</h3>
      <FigureStrip
        figures={[
          { label: 'Wind', value: <Value value={formatWind(metar)} /> },
          { label: 'Visibility', value: <Value value={formatVisibility(metar)} /> },
          { label: 'Altimeter', value: <Value value={formatAltimeter(metar)} /> },
        ]}
      />
      <FactList
        facts={[
          { label: 'Clouds', value: formatClouds(metar) },
          { label: 'Temp / dew', value: formatTemperature(metar) },
          { label: 'Flight category', value: <FlightCategory value={metar.flightCategory} /> },
          {
            label: 'Observed',
            value: (
              <span>
                {observed.time}, {observed.age} ago
                {observed.old ? <span className="text-warn-fg"> · Old observation</span> : null}
              </span>
            ),
          },
          ...(metar.weather ? [{ label: 'Weather', value: metar.weather }] : []),
        ]}
      />
      <p className="m-0 font-mono text-xs text-fg-muted break-words">{metar.raw}</p>
    </div>
  )
}

function FlightCategory({ value }: Readonly<{ value: Metar['flightCategory'] }>): ReactNode {
  const label = formatFlightCategory(value)
  if (value === null) return label
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-control px-1.5 py-0.5 text-xs font-medium ${CATEGORY_CLASS[value]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}
