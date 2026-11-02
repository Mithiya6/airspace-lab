import { type AircraftPosition, zonesAt } from '@common/airspaceQuery.ts'
import type { AirspaceZone } from '@common/airspace.ts'
import { useCallback } from 'react'
import { useAirspace } from './useAirspace.ts'

/** A finder over the loaded airspace. Before it loads, every answer is "no zones". */
export function useZonesAt(): (position: AircraftPosition) => AirspaceZone[] {
  const { data } = useAirspace()
  const zones = data?.zones
  return useCallback((position: AircraftPosition) => (zones ? zonesAt(zones, position) : []), [zones])
}
