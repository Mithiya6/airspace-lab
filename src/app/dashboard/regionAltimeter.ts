import { nearestAltimeter, type AltimeterReading } from '@common/altitude.ts'
import type { LngLat } from '@common/geo.ts'
import type { Metar } from '@common/weather.ts'
import { useMemo } from 'react'
import { activeRegion } from '../../shared/config/region.ts'
import { useNow } from '../../shared/hooks/useNow.ts'

const ALTIMETER_TICK_MS = 60_000

export function regionAltimeter(metars: readonly Metar[], now: number): AltimeterReading | null {
  const [[west, south], [east, north]] = activeRegion.dataBounds
  const centre: LngLat = [(west + east) / 2, (south + north) / 2]
  return nearestAltimeter(centre, metars, now)
}

export function useRegionAltimeter(metars: readonly Metar[] | undefined): AltimeterReading | null {
  const now = useNow(ALTIMETER_TICK_MS)
  return useMemo(() => (metars === undefined ? null : regionAltimeter(metars, now)), [metars, now])
}
