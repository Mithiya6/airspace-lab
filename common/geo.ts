import { z } from 'zod'

/** A point on Earth: longitude first, then latitude (x, y — the order maps use). */
export type LngLat = [lng: number, lat: number]

/** A rectangle on Earth: south-west corner, then north-east corner. */
export type Bounds = [southWest: LngLat, northEast: LngLat]
export const Longitude = z.number().min(-180).max(180)
export const Latitude = z.number().min(-90).max(90)
