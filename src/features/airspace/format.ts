import type { AirspaceZone } from '@common/airspace.ts'
import { metresToFeet } from '@common/units.ts'

const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

export function zoneLabel(zone: AirspaceZone): string {
  return `${zone.ident} Class ${zone.airspaceClass}`
}

export function zoneName(zone: AirspaceZone): string {
  return zone.name.toLowerCase().replace(/\b\p{L}/gu, (letter) => letter.toUpperCase())
}

export function formatLimit({ altitudeM, reference }: AirspaceZone['floor']): string {
  return reference === 'SFC' ? 'Surface' : `${feet.format(metresToFeet(altitudeM))} ft MSL`
}

export function formatCeiling(ceiling: AirspaceZone['ceiling']): string {
  return ceiling.inclusive ? formatLimit(ceiling) : `Below ${formatLimit(ceiling)}`
}

export function airspaceReason(zones: readonly AirspaceZone[]): string | null {
  const [first, ...rest] = zones
  if (!first) return null
  return rest.length > 0 ? `in ${zoneLabel(first)} +${rest.length}` : `in ${zoneLabel(first)}`
}

export function formatHours(hours: AirspaceZone['hours']): string {
  return hours === 'continuous' ? 'Continuous' : 'Part-time (hours not in this data)'
}
