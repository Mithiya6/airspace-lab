import type { AltimeterReading } from '@common/altitude.ts'
import { mslAltitudeM } from '@common/altitude.ts'
import { type AircraftPosition, zonesAt } from '@common/airspaceQuery.ts'
import type { AirspaceZone } from '@common/airspace.ts'
import { useCallback } from 'react'
import { useAirspace } from './useAirspace.ts'

export function useZonesAt(altimeter: AltimeterReading | null = null): (position: AircraftPosition) => AirspaceZone[] {
  const { data } = useAirspace()
  const zones = data?.zones
  return useCallback(
    (position: AircraftPosition) => {
      if (!zones) return []
      return zonesAt(zones, {
        ...position,
        altitudeM: position.onGround ? position.altitudeM : mslAltitudeM(position.altitudeM, altimeter),
      })
    },
    [zones, altimeter],
  )
}
