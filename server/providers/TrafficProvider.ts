import type { TrafficSnapshot } from '@common/aircraft.ts'
import type { Bounds } from '@common/geo.ts'

export type TrafficProvider = {
  getSnapshot(bounds: Bounds): Promise<TrafficSnapshot>
  getLowTraffic(bounds: Bounds, maxAltitudeM: number): Promise<TrafficSnapshot>
}
