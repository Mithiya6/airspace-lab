import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'

export const Aircraft = z.object({
  icao24: z.string().regex(/^~?[0-9a-f]{6}$/),
  callsign: z.string().max(8).nullable(),
  onGround: z.boolean(),
  position: z.tuple([Longitude, Latitude]),
  registration: z.string().max(10).nullable(),
  altitudeM: z.number().nullable(),
  typeCode: z.string().max(4).nullable(),
  groundSpeedMps: z.number().min(0).nullable(),
  trackDeg: z.number().min(0).lt(360).nullable(),
  verticalRateMps: z.number().nullable(),
})

export type Aircraft = z.infer<typeof Aircraft>

export const TrafficSnapshot = z.object({
  time: z.iso.datetime(),
  source: z.enum(['adsblol', 'fixture']),
  aircraft: z.array(Aircraft).max(5000),
})

export type TrafficSnapshot = z.infer<typeof TrafficSnapshot>

