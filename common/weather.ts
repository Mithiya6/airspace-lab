import { z } from 'zod'
import { Latitude, Longitude } from './geo.ts'

const CLOUD_COVERS = ['SKC', 'CLR', 'FEW', 'SCT', 'BKN', 'OVC', 'OVX'] as const

const CloudLayer = z.object({
  cover: z.enum(CLOUD_COVERS),
  baseM: z.number().min(0).nullable(),
})

const WindDirection = z.union([z.number().min(0).lt(360), z.literal('variable')])

export const Metar = z.object({
  icao: z.string().regex(/^[A-Z0-9]{4}$/),
  observedAt: z.iso.datetime(),
  position: z.tuple([Longitude, Latitude]),
  windDirDeg: WindDirection.nullable(),
  windSpeedMs: z.number().min(0).nullable(),
  windGustMs: z.number().min(0).nullable(),
  visibilityM: z.number().min(0).nullable(),
  visibilityAtLeast: z.boolean(),
  altimeterPa: z.number().positive().nullable(),
  temperatureC: z.number().nullable(),
  dewpointC: z.number().nullable(),
  clouds: z.array(CloudLayer).max(8),
  verticalVisibilityM: z.number().min(0).nullable(),
  weather: z.string().max(50).nullable(),
  flightCategory: z.enum(['VFR', 'MVFR', 'IFR', 'LIFR']).nullable(),
  raw: z.string().min(1).max(300),
})

export type Metar = z.infer<typeof Metar>

export const WeatherSnapshot = z.object({
  metars: z.array(Metar).max(500),
  fetchedAt: z.iso.datetime(),
})

export type WeatherSnapshot = z.infer<typeof WeatherSnapshot>
