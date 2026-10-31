import type { TrafficSnapshot } from '@common/aircraft.ts'
import type { Bounds } from '@common/geo.ts'

export type TrafficProvider = {
  getSnapshot(bounds: Bounds): Promise<TrafficSnapshot>
}

export class UpstreamError extends Error {
  override readonly name = 'UpstreamError'
}
