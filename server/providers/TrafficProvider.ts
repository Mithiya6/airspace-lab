import type { TrafficSnapshot } from '@common/aircraft.ts'

export type TrafficProvider = {
  getSnapshot(): Promise<TrafficSnapshot>
}
