import type { LayersList } from '@deck.gl/core'
import { MapLibreOverlay } from '@deck.gl/maplibre'
import { MapLibreMap, NavigationControl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useEffectEvent, useRef } from 'react'
import type { Bounds, LngLat } from '@common/geo.ts'
import './maplibreWorker.ts'

type BaseMapProps = Readonly<{
  styleUrl: string
  initialBounds: Bounds
  ariaLabel: string
  /** Credits for the data drawn on top of the basemap, shown in the map's attribution (HTML allowed). */
  attribution?: readonly string[]
  layers?: LayersList
  /** A click that hit no layer object, with where it landed. */
  onEmptyClick?: (point: LngLat) => void
  onReady?: (map: MapLibreMap) => void
  /** The visible area and the map's width on screen, so callers can tell how big things are in pixels. */
  onViewChange?: (bounds: Bounds, widthPx: number) => void
  className?: string
}>

function visibleBounds(map: MapLibreMap): Bounds {
  const b = map.getBounds()
  return [
    [b.getWest(), b.getSouth()],
    [b.getEast(), b.getNorth()],
  ]
}

export default function BaseMap({
  styleUrl,
  initialBounds,
  ariaLabel,
  attribution,
  layers,
  onEmptyClick,
  onReady,
  onViewChange,
  className,
}: BaseMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<MapLibreOverlay | null>(null)

  // Let the effect call the latest callbacks without re-creating the map when they change.
  const handleReady = useEffectEvent((map: MapLibreMap) => onReady?.(map))
  const handleEmptyClick = useEffectEvent((point: LngLat) => onEmptyClick?.(point))
  const handleViewChange = useEffectEvent((map: MapLibreMap) =>
    onViewChange?.(visibleBounds(map), map.getContainer().clientWidth),
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = new MapLibreMap({
      container,
      style: styleUrl,
      bounds: initialBounds,
      fitBoundsOptions: { padding: 24 },
      attributionControl: { customAttribution: attribution ? [...attribution] : [] },
    })
    map.addControl(new NavigationControl(), 'bottom-right')

    const overlay = new MapLibreOverlay({
      interleaved: true,
      onClick: ({ picked, coordinate }) => {
        const [lng, lat] = coordinate ?? []
        if (!picked && lng !== undefined && lat !== undefined) handleEmptyClick([lng, lat])
      },
      getCursor: () => 'default',
    })
    map.addControl(overlay)
    overlayRef.current = overlay
    map.once('load', () => {
      handleReady(map)
      handleViewChange(map)
    })
    // moveend fires once when a pan or zoom settles, not on every frame; resize covers a rotated phone.
    map.on('moveend', () => handleViewChange(map))
    map.on('resize', () => handleViewChange(map))

    return () => {
      overlayRef.current = null
      map.remove()
    }
    // Created once per mount: styleUrl, initialBounds and attribution are read only at creation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    overlayRef.current?.setProps({ layers: layers ?? [] })
  }, [layers])

  return <div ref={containerRef} role="region" aria-label={ariaLabel} className={className} />
}
