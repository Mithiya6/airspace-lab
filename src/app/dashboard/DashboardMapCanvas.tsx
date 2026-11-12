import type { MapLibreMap } from 'maplibre-gl'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useAirportSelection } from '../../features/airports/airportSelectionStore.ts'
import { createAirportLayers } from '../../features/airports/map.ts'
import { useAirports } from '../../features/airports/useAirports.ts'
import { createAirspaceLayers } from '../../features/airspace/airspaceLayers.ts'
import { useAirspace, useZoneSelection } from '../../features/airspace/index.ts'
import { createHereMarker } from '../../features/drone/hereMarker.ts'
import { useUasGrid } from '../../features/drone/index.ts'
import { createUasGridLayers } from '../../features/drone/uasGridLayers.ts'
import { createEvidenceLayers } from '../../features/evidence/evidenceLayers.ts'
import { useCeilingEvidence } from '../../features/evidence/useCeilingEvidence.ts'
import { useRestrictions, useTfrs } from '../../features/restrictions/index.ts'
import { createRestrictionLayers } from '../../features/restrictions/restrictionLayers.ts'
import { createAircraftLayers, type AircraftHover } from '../../features/traffic/aircraftLayers.ts'
import { aircraftLabel, useAircraftSelection, useTraffic } from '../../features/traffic/index.ts'
import BaseMap from '../../map/BaseMap.tsx'
import { activeRegion } from '../../shared/config/region.ts'
import { useDroneCheckMode } from './droneCheckModeStore.ts'
import { useLayerVisibility } from './layerVisibilityStore.ts'
import { useMapView } from './mapViewStore.ts'

const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'
const FOCUS_ZOOM = 9
const AIRPORT_FOCUS_ZOOM = 11

export default function DashboardMapCanvas() {
  const { data } = useTraffic()
  const { data: airspace } = useAirspace()
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const selectedAirportId = useAirportSelection((s) => s.selectedId)
  const selectAirport = useAirportSelection((s) => s.select)
  const selectedZoneId = useZoneSelection((s) => s.selectedId)
  const selectZone = useZoneSelection((s) => s.select)
  const selectZoneAt = useZoneSelection((s) => s.selectAt)
  const selectZonePoint = useZoneSelection((s) => s.selectPoint)
  const zonePoint = useZoneSelection((s) => s.point)
  const checking = useDroneCheckMode((s) => s.active)
  const showTraffic = useLayerVisibility((s) => s.visible.traffic)
  const showAirspace = useLayerVisibility((s) => s.visible.airspace)
  const showAirports = useLayerVisibility((s) => s.visible.airports)
  const showPrivateAirfields = useLayerVisibility((s) => s.visible.privateAirfields)
  const showUasGrid = useLayerVisibility((s) => s.visible.uasGrid)
  const { data: uasGrid } = useUasGrid({ enabled: showUasGrid })
  const showEvidence = useLayerVisibility((s) => s.visible.ceilingEvidence)
  const { data: evidence } = useCeilingEvidence({ enabled: showEvidence })
  const showTfrs = useLayerVisibility((s) => s.visible.tfrs)
  const showRestrictions = useLayerVisibility((s) => s.visible.restrictions)
  const { data: tfrs } = useTfrs({ enabled: showTfrs })
  const { data: restrictions } = useRestrictions({ enabled: showRestrictions })
  const { data: airportSnapshot } = useAirports({
    enabled: showAirports || showPrivateAirfields || selectedAirportId !== null,
  })
  const view = useMapView((s) => s.bounds)
  const widthPx = useMapView((s) => s.widthPx)
  const setView = useMapView((s) => s.setView)
  const [hover, setHover] = useState<AircraftHover | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)

  const uasGridLayers = useMemo(
    () =>
      showUasGrid
        ? createUasGridLayers(uasGrid?.cells ?? [], view, widthPx)
        : [],
    [showUasGrid, uasGrid, view, widthPx],
  )
  const evidenceLayers = useMemo(
    () => (showEvidence ? createEvidenceLayers(evidence?.cells ?? []) : []),
    [showEvidence, evidence],
  )
  const airspaceLayers = useMemo(
    () =>
      showAirspace
        ? createAirspaceLayers(airspace?.zones ?? [], {
            selectedId: selectedZoneId,
            onSelect: (zoneId, point) => selectZoneAt(point, zoneId),
            pickable: !checking,
          })
        : [],
    [showAirspace, airspace, selectedZoneId, selectZoneAt, checking],
  )
  const restrictionLayers = useMemo(
    () =>
      createRestrictionLayers([
        ...(showRestrictions ? (restrictions?.restrictions ?? []) : []),
        ...(showTfrs ? (tfrs?.restrictions ?? []) : []),
      ]),
    [showRestrictions, restrictions, showTfrs, tfrs],
  )
  const airportLayers = useMemo(() => {
    if (!showAirports && !showPrivateAirfields) return []
    const airports = (airportSnapshot?.airports ?? []).filter((airport) =>
      airport.privateUse ? showPrivateAirfields : showAirports,
    )
    return createAirportLayers(airports, {
      view,
      selectedId: selectedAirportId,
      onSelect: selectAirport,
      pickable: !checking,
    })
  }, [showAirports, showPrivateAirfields, airportSnapshot, view, selectedAirportId, selectAirport, checking])
  const aircraftLayers = useMemo(
    () =>
      showTraffic
        ? createAircraftLayers(data?.aircraft ?? [], {
            selectedId,
            onSelect: select,
            onHover: setHover,
            pickable: !checking,
          })
        : [],
    [showTraffic, data, selectedId, select, checking],
  )
  const hereLayers = useMemo(() => createHereMarker(checking ? zonePoint : null), [checking, zonePoint])

  const layers = useMemo(
    () => [
      ...uasGridLayers,
      ...evidenceLayers,
      ...airspaceLayers,
      ...restrictionLayers,
      ...airportLayers,
      ...hereLayers,
      ...aircraftLayers,
    ],
    [uasGridLayers, evidenceLayers, airspaceLayers, restrictionLayers, airportLayers, hereLayers, aircraftLayers],
  )

  const focusAircraft = useEffectEvent((icao24: string) => {
    const map = mapRef.current
    const aircraft = data?.aircraft.find((a) => a.icao24 === icao24)
    if (!map || !aircraft || map.getBounds().contains(aircraft.position)) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.easeTo({ center: aircraft.position, zoom: Math.max(map.getZoom(), FOCUS_ZOOM), duration: reduceMotion ? 0 : 800 })
  })

  const focusAirport = useEffectEvent((airportId: string) => {
    const map = mapRef.current
    const airport = airportSnapshot?.airports.find((a) => a.id === airportId)
    if (!map || !airport || map.getBounds().contains(airport.position)) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.easeTo({
      center: airport.position,
      zoom: Math.max(map.getZoom(), AIRPORT_FOCUS_ZOOM),
      duration: reduceMotion ? 0 : 800,
    })
  })

  useEffect(() => {
    if (selectedId) focusAircraft(selectedId)
  }, [selectedId])

  useEffect(() => {
    if (selectedAirportId) focusAirport(selectedAirportId)
  }, [selectedAirportId])

  return (
    <div className="relative h-full w-full">
      <BaseMap
        styleUrl={DARK_STYLE_URL}
        initialBounds={activeRegion.dataBounds}
        ariaLabel={`Map of ${activeRegion.name}`}
        layers={layers}
        onEmptyClick={
          checking
            ? selectZonePoint
            : () => {
                select(null)
                selectAirport(null)
                selectZone(null)
              }
        }
        cursor={checking ? 'crosshair' : 'default'}
        onReady={(map) => {
          mapRef.current = map
        }}
        onViewChange={setView}
        className="h-full w-full"
      />
      {showTraffic && hover && !checking && (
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
