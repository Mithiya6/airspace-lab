import { useMemo, useState } from 'react'
import { aircraftLabel, useAircraftSelection, useTraffic } from '../../features/traffic/index.ts'
import { type AircraftHover, createAircraftLayers } from '../../features/traffic/map.ts'
import BaseMap from '../../map/BaseMap.tsx'
import { activeRegion } from '../../shared/config/region.ts'
import { useLayerVisibility } from './layerVisibilityStore.ts'

const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'

export default function DashboardMapCanvas() {
  const { data } = useTraffic()
  const selectedId = useAircraftSelection((s) => s.selectedId)
  const select = useAircraftSelection((s) => s.select)
  const showTraffic = useLayerVisibility((s) => s.visible.traffic)
  const [hover, setHover] = useState<AircraftHover | null>(null)

  const layers = useMemo(
    () =>
      showTraffic
        ? createAircraftLayers(data?.aircraft ?? [], { selectedId, onSelect: select, onHover: setHover })
        : [],
    [showTraffic, data, selectedId, select],
  )

  return (
    <div className="relative h-full w-full">
      <BaseMap
        styleUrl={DARK_STYLE_URL}
        initialBounds={activeRegion.dataBounds}
        ariaLabel={`Map of ${activeRegion.name}`}
        layers={layers}
        onEmptyClick={() => select(null)}
        className="h-full w-full"
      />
      {showTraffic && hover && (
        // Mouse-only hint; the same data is in the Details panel and the aircraft list.
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 rounded-control border border-line bg-surface px-2 py-1 font-mono text-xs text-fg shadow-lg"
          style={{ left: hover.x + 14, top: hover.y + 14 }}
        >
          {aircraftLabel(hover.aircraft)}
        </div>
      )}
    </div>
  )
}
