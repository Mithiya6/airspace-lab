import { GroundElevation, roundToElevationGrid } from '@common/elevation.ts'
import type { LngLat } from '@common/geo.ts'
import { feetToMetres } from '@common/units.ts'
import type { ElevationProvider } from '../ElevationProvider.ts'

const GROUND_MSL_M = feetToMetres(10)

export const fixtureElevationProvider: ElevationProvider = {
  async getElevation([lng, lat]: LngLat) {
    return GroundElevation.parse({
      source: 'fixture',
      position: [roundToElevationGrid(lng), roundToElevationGrid(lat)],
      groundMslM: GROUND_MSL_M,
    })
  },
}
