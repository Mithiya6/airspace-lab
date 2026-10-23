import type { LngLat } from '@contracts/geo.ts'
import type { MapLibreMap } from 'maplibre-gl'
import { lazy, Suspense, useCallback, useEffect, useRef } from 'react'
import { MapErrorBoundary } from '../../map/MapErrorBoundary.tsx'
import { activeRegion } from '../../shared/config/region.ts'

const BaseMap = lazy(() => import('../../map/BaseMap.tsx'))

const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'

type DashboardMapProps = Readonly<{
  /** Called with the clicked position. Later: zone and flight clicks get their own callbacks. */
  onMapClick?: (point: LngLat) => void
}>

export function DashboardMap({ onMapClick }: DashboardMapProps) {
  // The map listener is attached once; the ref lets it always call the latest onMapClick.
  const onMapClickRef = useRef(onMapClick)
  useEffect(() => {
    onMapClickRef.current = onMapClick
  })

  const handleReady = useCallback((map: MapLibreMap) => {
    map.on('click', (event) => onMapClickRef.current?.([event.lngLat.lng, event.lngLat.lat]))
  }, [])

  return (
    <MapErrorBoundary>
      <Suspense fallback={<p role="status" className="p-4 text-fg-muted">Loading map…</p>}>
        <BaseMap
          styleUrl={DARK_STYLE_URL}
          initialBounds={activeRegion.dataBounds}
          ariaLabel={`Map of ${activeRegion.name}`}
          onReady={handleReady}
          className="h-full w-full"
        />
      </Suspense>
    </MapErrorBoundary>
  )
}
