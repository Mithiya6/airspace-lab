import type { ReactNode } from 'react'
import { ErrorBoundary } from '../shared/ui/ErrorBoundary.tsx'

type MapErrorBoundaryProps = Readonly<{ children: ReactNode }>

/**
 * Keeps a map failure (no WebGL, style or tiles unreachable, chunk failed to load)
 * inside the map area, so the rest of the dashboard keeps working.
 */
export function MapErrorBoundary({ children }: MapErrorBoundaryProps) {
  return (
    <ErrorBoundary
      onError={(error) => console.error('Map failed to render', error)}
      fallback={({ reset }) => (
        <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 bg-surface p-6 text-center">
          <p className="font-semibold">The map couldn’t load.</p>
          <p className="text-fg-muted">Your browser may not support WebGL, or the map service is unreachable.</p>
          <button
            type="button"
            onClick={reset}
            className="rounded-control border border-control px-3 py-2 hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus"
          >
            Try again
          </button>
        </div>
      )}
    >
      {children}
    </ErrorBoundary>
  )
}
