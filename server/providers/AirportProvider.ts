import type { AirportSnapshot } from '@common/airports.ts'
import type { Bounds } from '@common/geo.ts'

export type AirportProvider = {
  getAirports(bounds: Bounds): Promise<AirportSnapshot>
}
