import { type AircraftPosition, zonesAt } from '@common/airspaceQuery.ts'
import type { AirspaceZone } from '@common/airspace.ts'
import { useCallback } from 'react'
import { useAirspace } from './useAirspace.ts'

export function useZonesAt(): (position: AircraftPosition) => AirspaceZone[] {
  const { data } = useAirspace()
  const zones = data?.zones
  return useCallback((position: AircraftPosition) => (zones ? zonesAt(zones, position) : []), [zones])
}
