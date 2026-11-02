import type { MapLibreMap } from 'maplibre-gl'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useAirspace, useZoneSelection } from '../../features/airspace/index.ts'
import { createAirspaceLayers } from '../../features/airspace/map.ts'
import { useUasGrid } from '../../features/drone/index.ts'
import { createHereMarker, createUasGridLayers } from '../../features/drone/map.ts'
import { aircraftLabel, useAircraftSelection, useTraffic } from '../../features/traffic/index.ts'
import { type AircraftHover, createAircraftLayers } from '../../features/traffic/map.ts'
import BaseMap from '../../map/BaseMap.tsx'
import { activeRegion } from '../../shared/config/region.ts'
import { useLayerVisibility } from './layerVisibilityStore.ts'
import { useMapView } from './mapViewStore.ts'

const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'
// adsb.lol's ODbL licence requires this credit to stay visible wherever the data is shown.
const DATA_CREDITS = [
  'Traffic © <a href="https://adsb.lol" target="_blank" rel="noreferrer">adsb.lol</a> (ODbL)',
  'Airspace and drone grid: <a href="https://adds-faa.opendata.arcgis.com" target="_blank" rel="noreferrer">FAA</a>',
  // Copernicus DEM's terms ask for a clear credit to the programme, and Open-Meteo's for a reference to it.
  'Elevation: Copernicus DEM via <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0)',
] as const
const FOCUS_ZOOM = 9

export default function DashboardMapCanvas() {
  const { data } = useTraffic()
  const { data: airspace } = useAirspace()
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const selectedZoneId = useZoneSelection((s) => s.selectedId)
  const selectZoneAt = useZoneSelection((s) => s.selectAt)
  const selectZonePoint = useZoneSelection((s) => s.selectPoint)
  const zonePoint = useZoneSelection((s) => s.point)
  const showTraffic = useLayerVisibility((s) => s.visible.traffic)
  const showAirspace = useLayerVisibility((s) => s.visible.airspace)
  const showUasGrid = useLayerVisibility((s) => s.visible.uasGrid)
  const { data: uasGrid } = useUasGrid({ enabled: showUasGrid })
  const view = useMapView((s) => s.bounds)
  const widthPx = useMapView((s) => s.widthPx)
  const setView = useMapView((s) => s.setView)
  const [hover, setHover] = useState<AircraftHover | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)

  // Separate memos: a traffic poll every 10 s must not rebuild the airspace or grid layers.
  // The grid depends on the view because its numbers appear only when zoomed in.
  const uasGridLayers = useMemo(
    () =>
      showUasGrid
        ? createUasGridLayers(uasGrid?.cells ?? [], view, widthPx)
        : [],
    [showUasGrid, uasGrid, view, widthPx],
  )
  const airspaceLayers = useMemo(
    () =>
      showAirspace
        ? createAirspaceLayers(airspace?.zones ?? [], {
            selectedId: selectedZoneId,
            onSelect: (zoneId, point) => selectZoneAt(point, zoneId),
          })
        : [],
    [showAirspace, airspace, selectedZoneId, selectZoneAt],
  )
  const aircraftLayers = useMemo(
    () =>
      showTraffic
        ? createAircraftLayers(data?.aircraft ?? [], { selectedId, onSelect: select, onHover: setHover })
        : [],
    [showTraffic, data, selectedId, select],
  )
  const hereLayers = useMemo(() => createHereMarker(zonePoint), [zonePoint])
  // Order is draw order: the drone grid at the bottom, then airspace, the checked point, aircraft on top.
  const layers = useMemo(
    () => [...uasGridLayers, ...airspaceLayers, ...hereLayers, ...aircraftLayers],
    [uasGridLayers, airspaceLayers, hereLayers, aircraftLayers],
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
        attribution={DATA_CREDITS}
        layers={layers}
        // A click on open map is "what applies here?": it opens the drone check for that spot. Aircraft and
        // zones are picked before this fires, so clicking them still selects them.
        onEmptyClick={selectZonePoint}
        onReady={(map) => {
          mapRef.current = map
        }}
        onViewChange={setView}
        className="h-full w-full"
      />
      {showTraffic && hover && (
        // Mouse-only hint; the same data is in the Details panel and in search.
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 rounded-control border border-line bg-surface px-2 py-1 font-mono text-xs text-fg"
          style={{ left: hover.x + 14, top: hover.y + 14 }}
        >
          {aircraftLabel(hover.aircraft)}
        </div>
      )}
    </div>
  )
}
