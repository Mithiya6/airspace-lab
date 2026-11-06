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
  layers?: LayersList
  onEmptyClick?: (point: LngLat) => void
  cursor?: string
  onReady?: (map: MapLibreMap) => void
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
  layers,
  onEmptyClick,
  cursor = 'default',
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
      attributionControl: false,
    })
    map.addControl(new NavigationControl(), 'bottom-right')

    const overlay = new MapLibreOverlay({
      interleaved: true,
      onClick: ({ picked, coordinate }) => {
        const [lng, lat] = coordinate ?? []
        if (!picked && lng !== undefined && lat !== undefined) handleEmptyClick([lng, lat])
      },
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
    // Created once per mount: styleUrl and initialBounds are read only at creation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    overlayRef.current?.setProps({ layers: layers ?? [] })
  }, [layers])

  useEffect(() => {
    overlayRef.current?.setProps({ getCursor: () => cursor })
  }, [cursor])

  return <div ref={containerRef} role="region" aria-label={ariaLabel} className={className} />
}
