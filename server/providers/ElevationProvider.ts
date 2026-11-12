import type { GroundElevation } from '@common/elevation.ts'
import type { LngLat } from '@common/geo.ts'

export type ElevationProvider = {
  getElevation(position: LngLat): Promise<GroundElevation>
}
