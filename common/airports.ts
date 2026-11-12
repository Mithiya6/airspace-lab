import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'

export const Airport = z.object({
  id: z.string().min(1).max(20),
  ident: z.string().min(1).max(4),
  icao: z
    .string()
    .regex(/^[A-Z0-9]{4}$/)
    .nullable(),
  name: z.string().min(1).max(120),
  kind: z.enum(['airport', 'heliport', 'seaplane']),
  privateUse: z.boolean(),
  military: z.boolean(),
  operational: z.boolean(),
  position: z.tuple([Longitude, Latitude]),
  elevationM: z.number().min(-500).max(9000),
  city: z.string().min(1).max(60).nullable(),
})

export type Airport = z.infer<typeof Airport>

export const AirportSnapshot = z.object({
  airports: z.array(Airport).max(1000),
  fetchedAt: z.iso.datetime(),
})

export type AirportSnapshot = z.infer<typeof AirportSnapshot>
