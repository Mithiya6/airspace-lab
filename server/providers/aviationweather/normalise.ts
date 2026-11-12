import { feetToMetres, hectopascalsToPa, knotsToMps, statuteMilesToMetres } from '@common/units.ts'
import { Metar } from '@common/weather.ts'
import { z } from 'zod'

const RawCloud = z.object({
  cover: z.string(),
  base: z.number().nullish(),
})

export const RawMetar = z.object({
  icaoId: z.string(),
  obsTime: z.number(),
  rawOb: z.string(),
  lat: z.number(),
  lon: z.number(),
  wdir: z.union([z.number(), z.literal('VRB')]).nullish(),
  wspd: z.number().nullish(),
  wgst: z.number().nullish(),
  visib: z.union([z.number(), z.string()]).nullish(),
  altim: z.number().nullish(),
  temp: z.number().nullish(),
  dewp: z.number().nullish(),
  clouds: z.array(RawCloud).nullish(),
  vertVis: z.number().nullish(),
  wxString: z.string().nullish(),
  fltCat: z.string().nullish(),
})

export type RawMetar = z.infer<typeof RawMetar>

function windDirection(wdir: RawMetar['wdir']): number | 'variable' | null | undefined {
  if (wdir == null) return null
  if (wdir === 'VRB') return 'variable'
  const direction = wdir === 360 ? 0 : wdir
  return direction >= 0 && direction < 360 ? direction : undefined
}

function visibility(visib: RawMetar['visib']): { visibilityM: number | null; visibilityAtLeast: boolean } | null {
  if (visib == null) return { visibilityM: null, visibilityAtLeast: false }
  if (typeof visib === 'number') {
    return Number.isFinite(visib) && visib >= 0
      ? { visibilityM: statuteMilesToMetres(visib), visibilityAtLeast: false }
      : null
  }
  const miles = /^(\d+(?:\.\d+)?)\+$/.exec(visib)?.[1]
  const parsed = miles === undefined ? Number.NaN : Number(miles)
  return Number.isFinite(parsed) ? { visibilityM: statuteMilesToMetres(parsed), visibilityAtLeast: true } : null
}

export function toMetar(raw: RawMetar): Metar | null {
  const observedAt = new Date(raw.obsTime * 1000)
  if (Number.isNaN(observedAt.getTime())) return null
  const direction = windDirection(raw.wdir)
  const seen = visibility(raw.visib)
  if (direction === undefined || seen === null) return null

  const weather = raw.wxString?.trim() ?? ''
  const metar = Metar.safeParse({
    icao: raw.icaoId,
    observedAt: observedAt.toISOString(),
    position: [raw.lon, raw.lat],
    windDirDeg: direction,
    windSpeedMs: raw.wspd == null ? null : knotsToMps(raw.wspd),
    windGustMs: raw.wgst == null ? null : knotsToMps(raw.wgst),
    visibilityM: seen.visibilityM,
    visibilityAtLeast: seen.visibilityAtLeast,
    altimeterPa: raw.altim == null ? null : hectopascalsToPa(raw.altim),
    temperatureC: raw.temp ?? null,
    dewpointC: raw.dewp ?? null,
    clouds: (raw.clouds ?? []).map((layer) => ({
      cover: layer.cover,
      baseM: layer.base == null ? null : feetToMetres(layer.base),
    })),
    // Cloud bases arrive in feet. Vertical visibility arrives in hundreds of feet: VV002 is 2.
    verticalVisibilityM: raw.vertVis == null ? null : feetToMetres(raw.vertVis * 100),
    weather: weather === '' ? null : weather,
    flightCategory: raw.fltCat ?? null,
    raw: raw.rawOb,
  })
  return metar.success ? metar.data : null
}

export function toMetarList(items: readonly unknown[]): Metar[] {
  return items.flatMap((item) => {
    const raw = RawMetar.safeParse(item)
    const metar = raw.success ? toMetar(raw.data) : null
    return metar ? [metar] : []
  })
}
