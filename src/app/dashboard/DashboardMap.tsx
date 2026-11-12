import { lazy, Suspense } from 'react'
import { MapErrorBoundary } from '../../map/MapErrorBoundary.tsx'

const DashboardMapCanvas = lazy(() => import('./DashboardMapCanvas.tsx'))

export function DashboardMap() {
  return (
    <MapErrorBoundary>
      <Suspense fallback={<p role="status" className="p-4 text-fg-muted">Loading map…</p>}>
        <DashboardMapCanvas />
      </Suspense>
    </MapErrorBoundary>
  )
}
