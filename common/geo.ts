import { z } from 'zod'

export type LngLat = [lng: number, lat: number]

export type Bounds = [southWest: LngLat, northEast: LngLat]

export function isInBounds([lng, lat]: LngLat, [[west, south], [east, north]]: Bounds): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north
}

const EARTH_RADIUS_M = 6_371_000
const RAD = Math.PI / 180

export function distanceM([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const a =
    Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lng2 - lng1) * RAD) / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a))
}

export function bearingDeg([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const y = Math.sin((lng2 - lng1) * RAD) * Math.cos(lat2 * RAD)
  const x =
    Math.cos(lat1 * RAD) * Math.sin(lat2 * RAD) - Math.sin(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.cos((lng2 - lng1) * RAD)
  return (Math.atan2(y, x) / RAD + 360) % 360
}

export const Longitude = z.number().min(-180).max(180)
export const Latitude = z.number().min(-90).max(90)

export const Ring = z
  .array(z.tuple([Longitude, Latitude]))
  .min(4)
  .refine((ring) => ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1], 'Ring must be closed')

export const Polygon = z.array(Ring).min(1)
