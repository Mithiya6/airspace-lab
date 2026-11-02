import type { AirspaceSnapshot } from '@common/airspace.ts'
import type { Bounds } from '@common/geo.ts'

export type AirspaceProvider = {
  getSnapshot(bounds: Bounds): Promise<AirspaceSnapshot>
}
