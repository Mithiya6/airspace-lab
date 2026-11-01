import type { MapLibreMap } from 'maplibre-gl'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { aircraftLabel, useAircraftSelection, useTraffic } from '../../features/traffic/index.ts'
import { type AircraftHover, createAircraftLayers } from '../../features/traffic/map.ts'
import BaseMap from '../../map/BaseMap.tsx'
import { activeRegion } from '../../shared/config/region.ts'
import { useLayerVisibility } from './layerVisibilityStore.ts'
import { useMapView } from './mapViewStore.ts'

const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'
const FOCUS_ZOOM = 9

export default function DashboardMapCanvas() {
  const { data } = useTraffic()
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const showTraffic = useLayerVisibility((s) => s.visible.traffic)
  const setBounds = useMapView((s) => s.setBounds)
  const [hover, setHover] = useState<AircraftHover | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)

  const layers = useMemo(
    () =>
      showTraffic
        ? createAircraftLayers(data?.aircraft ?? [], { selectedId, onSelect: select, onHover: setHover })
        : [],
    [showTraffic, data, selectedId, select],
  )

  // Bring a newly selected aircraft into view (e.g. picked from search). Reads the latest data without
  // re-running on every poll, so the camera only moves when the selection changes.
  const focusSelected = useEffectEvent((icao24: string) => {
    const map = mapRef.current
    const aircraft = data?.aircraft.find((a) => a.icao24 === icao24)
    if (!map || !aircraft || map.getBounds().contains(aircraft.position)) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.easeTo({ center: aircraft.position, zoom: Math.max(map.getZoom(), FOCUS_ZOOM), duration: reduceMotion ? 0 : 800 })
  })

  useEffect(() => {
    if (selectedId) focusSelected(selectedId)
  }, [selectedId])

  return (
    <div className="relative h-full w-full">
      <BaseMap
        styleUrl={DARK_STYLE_URL}
        initialBounds={activeRegion.dataBounds}
        ariaLabel={`Map of ${activeRegion.name}`}
        layers={layers}
        onEmptyClick={() => select(null)}
        onReady={(map) => {
          mapRef.current = map
        }}
        onViewChange={setBounds}
        className="h-full w-full"
      />
      {showTraffic && hover && (
        // Mouse-only hint; the same data is in the Details panel and in search.
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 rounded-control border border-line bg-surface px-2 py-1 font-mono text-xs text-fg shadow-float"
          style={{ left: hover.x + 14, top: hover.y + 14 }}
        >
          {aircraftLabel(hover.aircraft)}
        </div>
      )}
    </div>
  )
}
