import { MapLibreMap, NavigationControl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useEffectEvent, useRef } from 'react'
import type { Bounds } from '@common/geo.ts'
import './maplibreWorker.ts'

type BaseMapProps = Readonly<{
  styleUrl: string
  initialBounds: Bounds
  ariaLabel: string
  onReady?: (map: MapLibreMap) => void
  className?: string
}>

export default function BaseMap({ styleUrl, initialBounds, ariaLabel, onReady, className }: BaseMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  // Lets the effect call the latest onReady without re-creating the map when it changes.
  const handleReady = useEffectEvent((map: MapLibreMap) => onReady?.(map))

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = new MapLibreMap({
      container,
      style: styleUrl,
      bounds: initialBounds,
      fitBoundsOptions: { padding: 24 },
    })
    map.addControl(new NavigationControl(), 'top-right')
    map.once('load', () => handleReady(map))

    return () => map.remove()
    // Created once per mount: styleUrl and initialBounds are read only at creation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={containerRef} role="region" aria-label={ariaLabel} className={className} />
}