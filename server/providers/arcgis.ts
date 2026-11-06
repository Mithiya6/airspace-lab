import { z } from 'zod'
import { UpstreamError } from './errors.ts'
import { fetchJson, type FetchJsonOptions } from './fetchJson.ts'

/** The FAA's ArcGIS organisation; every layer used here is a FeatureServer under it. */
export const FAA_ARCGIS_SERVICES = 'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services'

type Position = [number, number]
const PolygonCoordinates = z.array(z.array(z.tuple([z.number(), z.number()])))

export const PolygonGeometry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('Polygon'), coordinates: PolygonCoordinates }),
  z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(PolygonCoordinates) }),
])

export type PolygonGeometry = z.infer<typeof PolygonGeometry>

export function polygonsOf(geometry: PolygonGeometry): Position[][][] {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
}

// Items stay unknown so one bad feature can't reject the whole response. ArcGIS reports query errors as
// HTTP 200 with an `error` body, which fails this shape.
const GeoJsonResponse = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(z.unknown()).max(2000),
  exceededTransferLimit: z.boolean().optional(),
  properties: z.object({ exceededTransferLimit: z.boolean().optional() }).optional(),
})

/** The features of an ArcGIS GeoJSON query, or an UpstreamError. */
export async function fetchGeoJsonFeatures(url: string, options: FetchJsonOptions): Promise<unknown[]> {
  const body = GeoJsonResponse.safeParse(await fetchJson(url, options))
  if (!body.success) throw new UpstreamError(`${options.source} response has an unexpected shape`)
  // A partial answer would silently drop features, which is worse than no answer.
  if (body.data.exceededTransferLimit || body.data.properties?.exceededTransferLimit) {
    throw new UpstreamError(`${options.source} response was truncated`)
  }
  return body.data.features
}
