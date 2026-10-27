import type { LngLat } from '@common/geo.ts'
import { Layers } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../shared/ui/Button.tsx'
import { ApiStatus } from '../ApiStatus.tsx'
import { DashboardLayout } from './DashboardLayout.tsx'
import { DashboardMap } from './DashboardMap.tsx'

export default function DashboardPage() {
  const [isLayersOpen, setIsLayersOpen] = useState(false)
  // Details is open exactly when something is selected — no separate "isOpen" state to keep in sync.
  // Temporary: clicked point.
  const [selectedPoint, setSelectedPoint] = useState<LngLat | null>(null)

  return (
    <DashboardLayout
      map={<DashboardMap onMapClick={setSelectedPoint} />}
      mapControls={
        <Button
          aria-expanded={isLayersOpen}
          aria-controls="dashboard-start-panel"
          onClick={() => setIsLayersOpen((open) => !open)}
          className="shadow-lg"
        >
          <Layers aria-hidden="true" size={18} />
          Layers
        </Button>
      }
      startPanel={{
        title: 'Layers',
        isOpen: isLayersOpen,
        onClose: () => setIsLayersOpen(false),
        content: <p className="text-fg-muted">Layer controls will appear here.</p>,
      }}
      endPanel={{
        title: 'Details',
        isOpen: selectedPoint !== null,
        onClose: () => setSelectedPoint(null),
        content: selectedPoint && (
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-fg-muted">Longitude</dt>
              <dd className="font-mono">{selectedPoint[0].toFixed(4)}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Latitude</dt>
              <dd className="font-mono">{selectedPoint[1].toFixed(4)}</dd>
            </div>
          </dl>
        ),
      }}
      statusBar={
        <>
          <span className="rounded-full border border-warn-line bg-warn-bg px-2 py-0.5 font-bold text-warn-fg">
            Not for operational use
          </span>
          <div className="ms-auto">
            <ApiStatus />
          </div>
        </>
      }
    />
  )
}
