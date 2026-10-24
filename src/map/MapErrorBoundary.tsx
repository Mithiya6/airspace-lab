import { Component, type ErrorInfo, type ReactNode } from 'react'

type MapErrorBoundaryProps = Readonly<{ children: ReactNode }>

type MapErrorBoundaryState = { hasError: boolean }

/**
 * Keeps a map failure (no WebGL, style or tiles unreachable, chunk failed to load)
 * inside the map area, so the rest of the dashboard keeps working.
 * React still requires a class for this — there is no hook equivalent.
 */
export class MapErrorBoundary extends Component<MapErrorBoundaryProps, MapErrorBoundaryState> {
  override state: MapErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): MapErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Map failed to render', error, info.componentStack)
  }

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children

    // Reload rather than "try again": React.lazy caches a failed chunk import, so re-rendering can't recover.
    return (
      <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 bg-surface p-6 text-center">
        <p className="font-semibold">The map couldn’t load.</p>
        <p className="text-fg-muted">Your browser may not support WebGL, or the map service is unreachable.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-control border border-control px-3 py-2 hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus"
        >
          Reload page
        </button>
      </div>
    )
  }
}
