import type { Airport } from '@common/airports.ts'
import { metresToFeet, metresToStatuteMiles, mpsToKnots, paToInchesHg } from '@common/units.ts'
import type { Metar } from '@common/weather.ts'

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const one = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const two = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const observedClock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: undefined,
})

export const METAR_OLD_AFTER_MS = 90 * 60 * 1000

export function airportLabel(airport: Airport): string {
  return `${airport.ident} · ${airport.name}`
}

export function formatAirportKind(kind: Airport['kind']): string {
  if (kind === 'heliport') return 'Heliport'
  if (kind === 'seaplane') return 'Seaplane base'
  return 'Airport'
}

export function formatAirportUse(airport: Airport): string {
  return airport.privateUse ? 'Private' : 'Public'
}

export function formatElevationFt(elevationM: number): string {
  return `${whole.format(metresToFeet(elevationM))} ft MSL`
}

export function formatWind(metar: Metar): string {
  if (metar.windSpeedMs === null) return '—'
  const kt = whole.format(mpsToKnots(metar.windSpeedMs))
  if (metar.windSpeedMs === 0) return 'Calm'
  if (metar.windDirDeg === 'variable') return `Variable ${kt} kt`
  if (metar.windDirDeg === null) return `${kt} kt`
  const gust =
    metar.windGustMs === null || metar.windGustMs <= metar.windSpeedMs
      ? ''
      : ` G${whole.format(mpsToKnots(metar.windGustMs))}`
  return `${formatWindDirection(metar.windDirDeg)} ${kt} kt${gust}`
}

function formatWindDirection(deg: number): string {
  const rounded = Math.round(deg)
  const shown = rounded === 0 ? 360 : rounded
  return `${String(shown).padStart(3, '0')}°`
}

export function formatVisibility(metar: Metar): string {
  if (metar.visibilityM === null) return '—'
  const sm = metresToStatuteMiles(metar.visibilityM)
  const rounded = sm >= 10 ? whole.format(sm) : one.format(sm)
  return metar.visibilityAtLeast ? `${rounded}+ SM` : `${rounded} SM`
}

export function formatAltimeter(metar: Metar): string {
  return metar.altimeterPa === null ? '—' : `${two.format(paToInchesHg(metar.altimeterPa))} inHg`
}

export function formatTemperature(metar: Metar): string {
  if (metar.temperatureC === null && metar.dewpointC === null) return '—'
  const temp = metar.temperatureC === null ? '—' : `${whole.format(metar.temperatureC)}°C`
  const dew = metar.dewpointC === null ? '—' : `${whole.format(metar.dewpointC)}°C`
  return `${temp} / ${dew}`
}

export function formatClouds(metar: Metar): string {
  if (metar.clouds.length === 0) return metar.verticalVisibilityM === null ? 'Clear / not reported' : 'Sky obscured'
  return metar.clouds
    .map((layer) => {
      if (layer.baseM === null) return layer.cover
      return `${layer.cover} ${whole.format(metresToFeet(layer.baseM))} ft`
    })
    .join(', ')
}

export function formatFlightCategory(category: Metar['flightCategory']): string {
  return category ?? 'Not reported'
}

export function formatObservedAt(metar: Metar, nowMs: number): { time: string; age: string; old: boolean } {
  const observed = new Date(metar.observedAt)
  const ageMs = nowMs - observed.getTime()
  return {
    time: `${observedClock.format(observed)} UTC`,
    age: formatAge(ageMs),
    old: ageMs > METAR_OLD_AFTER_MS,
  }
}

function formatAge(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  if (seconds < 60) return `${seconds} s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`
  return `${Math.floor(seconds / 3600)} h`
}
