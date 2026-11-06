import { z } from 'zod'

/** A point on Earth: longitude first, then latitude (x, y — the order maps use). */
export type LngLat = [lng: number, lat: number]

/** A rectangle on Earth: south-west corner, then north-east corner. */
export type Bounds = [southWest: LngLat, northEast: LngLat]

export function isInBounds([lng, lat]: LngLat, [[west, south], [east, north]]: Bounds): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north
}

export const Longitude = z.number().min(-180).max(180)
export const Latitude = z.number().min(-90).max(90)

export const Ring = z
  .array(z.tuple([Longitude, Latitude]))
  .min(4)
  .refine((ring) => ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1], 'Ring must be closed')

/** GeoJSON polygon rings: the outline first, then any holes. */
export const Polygon = z.array(Ring).min(1)
