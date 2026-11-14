import { z } from 'zod'

export { bearingDeg, distanceM, isInBounds, type Bounds, type LngLat } from './geoMath.ts'

export const Longitude = z.number().min(-180).max(180)
export const Latitude = z.number().min(-90).max(90)

export const Ring = z
  .array(z.tuple([Longitude, Latitude]))
  .min(4)
  .refine((ring) => ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1], 'Ring must be closed')

export const Polygon = z.array(Ring).min(1)
