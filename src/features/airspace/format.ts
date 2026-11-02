import type { AirspaceZone } from '@common/airspace.ts'
import { metresToFeet } from '@common/units.ts'

const feet = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** "SFO Class B": how pilots and charts name a zone. */
export function zoneLabel(zone: AirspaceZone): string {
  return `${zone.ident} Class ${zone.airspaceClass}`
}

/** "SAN FRANCISCO CLASS B" → "San Francisco Class B". */
export function zoneName(zone: AirspaceZone): string {
  return zone.name.toLowerCase().replace(/\b\p{L}/gu, (letter) => letter.toUpperCase())
}

export function formatLimit({ altitudeM, reference }: AirspaceZone['floor']): string {
  return reference === 'SFC' ? 'Surface' : `${feet.format(metresToFeet(altitudeM))} ft MSL`
}

export function formatCeiling(ceiling: AirspaceZone['ceiling']): string {
  return ceiling.inclusive ? formatLimit(ceiling) : `Below ${formatLimit(ceiling)}`
}

/** A short reason for a list row: "in OAK Class C", or "in SFO Class B +1" when zones overlap. */
export function airspaceReason(zones: readonly AirspaceZone[]): string | null {
  const [first, ...rest] = zones
  if (!first) return null
  return rest.length > 0 ? `in ${zoneLabel(first)} +${rest.length}` : `in ${zoneLabel(first)}`
}

export function formatHours(hours: AirspaceZone['hours']): string {
  // Part-time zones follow published facility hours, changed by NOTAM. Neither is in this dataset, so the app
  // never says whether the zone is active now.
  return hours === 'continuous' ? 'Continuous' : 'Part-time (hours not in this data)'
}
