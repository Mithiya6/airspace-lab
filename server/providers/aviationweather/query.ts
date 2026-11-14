import type { Bounds } from '@common/geoMath.ts'

const METAR_URL = 'https://aviationweather.gov/api/data/metar'

export function metarQueryUrl([[west, south], [east, north]]: Bounds): string {
  const params = new URLSearchParams({
    bbox: `${south},${west},${north},${east}`,
    format: 'json',
  })
  return `${METAR_URL}?${params}`
}
